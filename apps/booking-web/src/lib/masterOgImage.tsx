import { ImageResponse } from "next/og";

export const ogImageSize = { height: 630, width: 1200 } as const;
export const ogImageContentType = "image/png";

// docs/design/design-tokens.json: brand.primary, brand.primarySoft,
// surface.canvas, content.primary and content.secondary.
const colors = {
  canvas: "#F7F8F7",
  primary: "#1A6247",
  primarySoft: "#E4EFEA",
  text: "#202522",
  textSecondary: "#636C67",
} as const;

/** Largest font size that keeps a name readable on one or two lines. */
export function getOgNameFontSize(name: string): number {
  if (name.length <= 18) return 112;
  if (name.length <= 32) return 84;
  if (name.length <= 56) return 64;
  return 48;
}

export function renderMasterOgImage({
  bookOnline,
  name,
}: {
  readonly bookOnline: string;
  readonly name: string;
}): ImageResponse {
  return new ImageResponse(
    <div
      style={{
        background: colors.canvas,
        display: "flex",
        flexDirection: "column",
        height: "100%",
        justifyContent: "space-between",
        padding: 72,
        width: "100%",
      }}
    >
      <div style={{ alignItems: "center", display: "flex" }}>
        <div
          style={{
            background: colors.primary,
            borderRadius: 16,
            height: 24,
            marginRight: 20,
            width: 24,
          }}
        />
        <div
          style={{
            color: colors.primary,
            fontSize: 44,
            fontWeight: 700,
            letterSpacing: -1,
          }}
        >
          Chvilio
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div
          style={{
            color: colors.text,
            fontSize: getOgNameFontSize(name),
            fontWeight: 700,
            lineHeight: 1.1,
            maxHeight: 280,
            overflow: "hidden",
          }}
        >
          {name}
        </div>
        <div
          style={{
            alignSelf: "flex-start",
            background: colors.primary,
            borderRadius: 16,
            color: "#FFFFFF",
            display: "flex",
            fontSize: 44,
            fontWeight: 600,
            marginTop: 40,
            padding: "16px 36px",
          }}
        >
          {bookOnline}
        </div>
      </div>
      <div
        style={{
          background: colors.primarySoft,
          borderRadius: 8,
          height: 12,
          width: "100%",
        }}
      />
    </div>,
    ogImageSize,
  );
}
