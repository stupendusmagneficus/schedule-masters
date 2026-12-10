import { describe, expect, it } from "vitest";

import { normalizeBookingSlug, normalizeBookingSlugInput } from "./slug";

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
