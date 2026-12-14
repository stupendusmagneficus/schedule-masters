import { createTranslator } from "@schedule-app/i18n";
import { headers } from "next/headers";
import { loadPublicBookingContext } from "../../src/lib/loadPublicBookingContext";
import {
  ogImageContentType,
  ogImageSize,
  renderMasterOgImage,
} from "../../src/lib/masterOgImage";
import { pickMetadataLocale } from "../../src/utils/masterPageMetadata";

export const alt = "Online booking";
export const size = ogImageSize;
export const contentType = ogImageContentType;

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await loadPublicBookingContext(slug);
  const requestHeaders = await headers();
  const t = createTranslator(
    pickMetadataLocale(requestHeaders.get("accept-language")),
  );
  return renderMasterOgImage({
    bookOnline: t("booking.ogBookOnline"),
    name: result.kind === "found" ? result.context.workspace.name : "Chvilio",
  });
}
