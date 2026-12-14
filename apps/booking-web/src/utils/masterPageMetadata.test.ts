import type { PublicBookingContext } from "@schedule-app/api";
import { describe, expect, it } from "vitest";
import {
  buildMasterPageDescription,
  buildMasterPageMetadata,
  buildMasterPageTitle,
  pickMetadataLocale,
  resolveSiteUrl,
} from "./masterPageMetadata";

function service(name: string, translations = {}) {
  return {
    category: null,
    currency: "CZK",
    description: null,
    durationMinutes: 60,
    id: name,
    name,
    priceAmount: 700,
    translations,
  };
}

const context: PublicBookingContext = {
  services: [
    service("Manicure"),
    service("Pedicure", {
      cz: { category: null, description: null, name: "Pedikúra" },
    }),
    service("Gel polish"),
    service("Nail art"),
  ],
  workspace: {
    about: null,
    address: null,
    cancellationPolicy: null,
    id: "w1",
    instagram: null,
    name: "Anna Nails",
    slug: "anna-nails",
    timezone: "Europe/Prague",
  },
};

describe("master page metadata", () => {
  it("titles the page with the master's name", () => {
    expect(buildMasterPageTitle(context, "en")).toBe(
      "Anna Nails — online booking",
    );
    expect(buildMasterPageTitle(context, "cz")).toBe(
      "Anna Nails — online rezervace",
    );
  });

  it("lists at most three services, localized", () => {
    expect(buildMasterPageDescription(context, "en")).toBe(
      "Book online: Manicure, Pedicure, Gel polish.",
    );
    expect(buildMasterPageDescription(context, "cz")).toBe(
      "Online rezervace: Manicure, Pedikúra, Gel polish.",
    );
  });

  it("has a generic description without services and caps its length", () => {
    expect(buildMasterPageDescription({ ...context, services: [] }, "en")).toBe(
      "Book an appointment online with Anna Nails.",
    );
    const long = buildMasterPageDescription(
      { ...context, services: [service("x".repeat(300))] },
      "en",
    );
    expect(long.length).toBeLessThanOrEqual(200);
    expect(long.endsWith("…")).toBe(true);
  });

  it("builds Open Graph and Twitter tags with an absolute base", () => {
    const metadata = buildMasterPageMetadata({
      context,
      locale: "en",
      siteUrl: "https://book.chvilio.test",
    });
    expect(metadata.title).toBe("Anna Nails — online booking");
    expect(metadata.metadataBase?.toString()).toBe(
      "https://book.chvilio.test/",
    );
    expect(metadata.alternates?.canonical).toBe("/anna-nails");
    expect(metadata.openGraph).toMatchObject({
      siteName: "Chvilio",
      title: "Anna Nails — online booking",
      type: "website",
      url: "/anna-nails",
    });
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image" });
  });

  it("uses the visitor's language and falls back to English", () => {
    expect(pickMetadataLocale("cs-CZ,cs;q=0.9,en;q=0.8")).toBe("cz");
    expect(pickMetadataLocale("cs")).toBe("cz");
    expect(pickMetadataLocale("uk")).toBe("uk");
    expect(pickMetadataLocale("de-DE")).toBe("en");
    expect(pickMetadataLocale(null)).toBe("en");
  });
});

describe("resolveSiteUrl", () => {
  it("prefers a configured https origin and drops any path", () => {
    expect(
      resolveSiteUrl({ configured: "https://book.chvilio.cz/some/path" }),
    ).toBe("https://book.chvilio.cz");
  });

  it("derives the origin from forwarded or plain host headers", () => {
    expect(
      resolveSiteUrl({
        forwardedHost: "book.chvilio.cz",
        forwardedProto: "https",
        host: "internal:3000",
      }),
    ).toBe("https://book.chvilio.cz");
    expect(resolveSiteUrl({ host: "127.0.0.1:3000" })).toBe(
      "http://127.0.0.1:3000",
    );
  });

  it("ignores an invalid configured value", () => {
    expect(
      resolveSiteUrl({ configured: "javascript:alert(1)", host: "a.example" }),
    ).toBe("https://a.example");
    expect(resolveSiteUrl({})).toBe("http://localhost:3000");
  });
});
