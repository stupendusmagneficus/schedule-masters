import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { BookingPage } from "../../src/components/BookingPage";
import { loadPublicBookingContext } from "../../src/lib/loadPublicBookingContext";
import {
  buildMasterPageMetadata,
  pickMetadataLocale,
  resolveSiteUrl,
} from "../../src/utils/masterPageMetadata";

type MasterPageProps = { readonly params: Promise<{ slug: string }> };

export async function generateMetadata({
  params,
}: MasterPageProps): Promise<Metadata> {
  const { slug } = await params;
  const result = await loadPublicBookingContext(slug);
  if (result.kind !== "found") return {};

  const requestHeaders = await headers();
  return buildMasterPageMetadata({
    context: result.context,
    locale: pickMetadataLocale(requestHeaders.get("accept-language")),
    siteUrl: resolveSiteUrl({
      configured: process.env.NEXT_PUBLIC_SITE_URL,
      forwardedHost: requestHeaders.get("x-forwarded-host"),
      forwardedProto: requestHeaders.get("x-forwarded-proto"),
      host: requestHeaders.get("host"),
    }),
  });
}

export default async function MasterPage({ params }: MasterPageProps) {
  const { slug } = await params;
  const result = await loadPublicBookingContext(slug);
  if (result.kind === "missing") notFound();
  const initialLocale = pickMetadataLocale(
    (await headers()).get("accept-language"),
  );
  // The backend was unreachable from the server: let the browser try itself.
  if (result.kind === "unavailable") {
    return (
      <BookingPage initialLocale={initialLocale} slug={decodeSlugParam(slug)} />
    );
  }
  return (
    <BookingPage
      initialContext={result.context}
      initialLocale={initialLocale}
      slug={result.context.workspace.slug}
    />
  );
}

function decodeSlugParam(slug: string): string {
  try {
    return decodeURIComponent(slug).toLowerCase();
  } catch {
    return slug;
  }
}
