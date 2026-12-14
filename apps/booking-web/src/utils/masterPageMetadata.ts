import type { PublicBookingContext } from "@schedule-app/api";
import {
  createTranslator,
  resolveLocale,
  type SupportedLocale,
} from "@schedule-app/i18n";
import type { Metadata } from "next";
import { getLocalizedServiceContent } from "./serviceSelection";

const maxServicesInDescription = 3;
const maxDescriptionLength = 200;

/** Locale of the visitor's first Accept-Language entry; English without one. */
export function pickMetadataLocale(
  acceptLanguage: string | null | undefined,
): SupportedLocale {
  const first = acceptLanguage?.split(",")[0]?.split(";")[0]?.trim();
  // Browsers send the bare ISO code "cs"; the app calls Czech "cz".
  return resolveLocale(first?.toLowerCase() === "cs" ? "cz" : first || null);
}

export function buildMasterPageTitle(
  context: PublicBookingContext,
  locale: SupportedLocale,
): string {
  return createTranslator(locale)("booking.metaTitle").replace(
    "{name}",
    context.workspace.name,
  );
}

export function buildMasterPageDescription(
  context: PublicBookingContext,
  locale: SupportedLocale,
): string {
  const t = createTranslator(locale);
  const names = context.services
    .slice(0, maxServicesInDescription)
    .map((service) => getLocalizedServiceContent(service, locale).name.trim())
    .filter(Boolean);
  const description = names.length
    ? t("booking.metaDescription").replace("{services}", names.join(", "))
    : t("booking.metaDescriptionGeneric").replace(
        "{name}",
        context.workspace.name,
      );
  return description.length > maxDescriptionLength
    ? `${description.slice(0, maxDescriptionLength - 1)}…`
    : description;
}

/** Title, description and social tags for `/<slug>`; the OG image comes from the route. */
export function buildMasterPageMetadata({
  context,
  locale,
  siteUrl,
}: {
  readonly context: PublicBookingContext;
  readonly locale: SupportedLocale;
  readonly siteUrl: string;
}): Metadata {
  const title = buildMasterPageTitle(context, locale);
  const description = buildMasterPageDescription(context, locale);
  const path = `/${context.workspace.slug}`;
  return {
    alternates: { canonical: path },
    description,
    metadataBase: new URL(siteUrl),
    openGraph: {
      description,
      siteName: "Chvilio",
      title,
      type: "website",
      url: path,
    },
    title,
    twitter: { card: "summary_large_image", description, title },
  };
}

/** Public origin for absolute URLs: configured, or derived from the request. */
export function resolveSiteUrl({
  configured,
  forwardedHost,
  forwardedProto,
  host,
}: {
  readonly configured?: string | null;
  readonly forwardedHost?: string | null;
  readonly forwardedProto?: string | null;
  readonly host?: string | null;
}): string {
  const fromConfig = parseOrigin(configured);
  if (fromConfig) return fromConfig;
  const hostname = (forwardedHost ?? host)?.split(",")[0]?.trim();
  const isLocal = Boolean(
    hostname && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(hostname),
  );
  const proto =
    forwardedProto?.split(",")[0]?.trim() === "http" || isLocal
      ? "http"
      : "https";
  return (
    parseOrigin(hostname ? `${proto}://${hostname}` : null) ??
    "http://localhost:3000"
  );
}

function parseOrigin(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.origin
      : null;
  } catch {
    return null;
  }
}
