import { describe, expect, it } from "vitest";

import {
  normalizeBookingSlug,
  normalizeBookingSlugInput,
  suggestBookingSlug,
} from "./slug";

describe("normalizeBookingSlug", () => {
  it("creates a lowercase URL-safe slug", () => {
    expect(normalizeBookingSlug(" Anna Nails ")).toBe("anna-nails");
  });

  it("collapses repeated separators", () => {
    expect(normalizeBookingSlug("anna---nails")).toBe("anna-nails");
  });

  it("keeps a typed hyphen until the master leaves the field", () => {
    expect(normalizeBookingSlugInput("anna-")).toBe("anna-");
    expect(normalizeBookingSlugInput("anna-n")).toBe("anna-n");
    expect(normalizeBookingSlugInput("Anna ")).toBe("anna-");
    expect(normalizeBookingSlugInput("-anna")).toBe("anna");
    expect(normalizeBookingSlug("anna-")).toBe("anna");
  });
});

describe("transliteration", () => {
  it("drops Czech and Slovak diacritics", () => {
    expect(normalizeBookingSlug("Petra Nováková")).toBe("petra-novakova");
    expect(normalizeBookingSlug("Žaneta Ďurčová")).toBe("zaneta-durcova");
  });

  it("turns Cyrillic into Latin letters", () => {
    expect(normalizeBookingSlug("Анна Маникюр")).toBe("anna-manikyur");
    expect(normalizeBookingSlug("Їжак Євгенія")).toBe("yizhak-yevgeniya");
  });
});

describe("suggestBookingSlug", () => {
  it("suggests a link from the name", () => {
    expect(suggestBookingSlug("Studio Anna Nails")).toBe("studio-anna-nails");
  });

  it("keeps the link short and without a trailing hyphen", () => {
    const slug = suggestBookingSlug(
      "Kosmetický salon u Kateřiny a Petry Novákové",
    );
    expect(slug.length).toBeLessThanOrEqual(40);
    expect(slug.endsWith("-")).toBe(false);
  });
});
