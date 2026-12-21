import { describe, expect, it } from "vitest";

import {
  findLocation,
  getLocationCode,
  isLocationColor,
  normalizeLocationName,
  suggestLocationColor,
} from "./workspaceLocations";

describe("workspace places", () => {
  it("trims names and rejects empty or long ones", () => {
    expect(normalizeLocationName("  Salon   Beauty ")).toBe("Salon Beauty");
    expect(normalizeLocationName("   ")).toBeNull();
    expect(normalizeLocationName("x".repeat(61))).toBeNull();
    expect(normalizeLocationName("x".repeat(60))).toHaveLength(60);
  });

  it("suggests a colour no other place uses", () => {
    expect(suggestLocationColor([])).toBe("green");
    expect(suggestLocationColor([{ color: "green" }])).toBe("blue");
    expect(suggestLocationColor([{ color: "green" }, { color: "blue" }])).toBe(
      "raspberry",
    );
    expect(
      suggestLocationColor(
        ["green", "blue", "raspberry", "orange", "teal"].map((color) => ({
          color: color as "green",
        })),
      ),
    ).toBe("green");
  });

  it("finds a place by id and ignores missing ones", () => {
    const places = [{ color: "blue" as const, id: "a", name: "A" }];
    expect(findLocation(places, "a")?.name).toBe("A");
    expect(findLocation(places, "b")).toBeNull();
    expect(findLocation(places, null)).toBeNull();
  });

  it("accepts only the five colours", () => {
    expect(isLocationColor("teal")).toBe(true);
    expect(isLocationColor("black")).toBe(false);
  });

  it("builds a short code for week cards", () => {
    expect(getLocationCode("Beauty Vinohrady")).toBe("BV");
    expect(getLocationCode("Салон «Лотос»")).toBe("СЛ");
    expect(getLocationCode("Лотос")).toBe("ЛО");
    expect(getLocationCode("  ")).toBe("");
  });
});
