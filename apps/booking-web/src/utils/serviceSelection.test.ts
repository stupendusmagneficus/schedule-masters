import type { PublicBookingService } from "@schedule-app/api";
import { describe, expect, it } from "vitest";
import {
  getInitialServiceSelection,
  getServiceSelectionSummary,
  matchesServiceQuery,
  normalizeSearchText,
} from "./serviceSelection";

const manicure: PublicBookingService = {
  id: "manicure",
  name: "Manicure",
  description: null,
  category: "Hands",
  durationMinutes: 90,
  priceAmount: 800,
  currency: "CZK",
};

const pedicure: PublicBookingService = {
  id: "pedicure",
  name: "Pedicure",
  description: null,
  category: "Feet",
  durationMinutes: 60,
  priceAmount: 600,
  currency: "CZK",
};

describe("getServiceSelectionSummary", () => {
  it("totals the duration and price of selected services", () => {
    expect(getServiceSelectionSummary([manicure, pedicure])).toEqual({
      durationMinutes: 150,
      priceAmount: 1400,
    });
  });

  it("returns zero totals for an empty selection", () => {
    expect(getServiceSelectionSummary([])).toEqual({
      durationMinutes: 0,
      priceAmount: 0,
    });
  });
});

describe("service search", () => {
  const manikura: PublicBookingService = {
    ...manicure,
    id: "manikura",
    name: "Klasická manikúra",
    category: "Ruce",
    description: "Péče o kůžičku",
  };

  it("ignores diacritics and letter case", () => {
    expect(normalizeSearchText("  Řasy ÚPRAVA ")).toBe("rasy uprava");
    expect(matchesServiceQuery(manikura, "cz", "manikura")).toBe(true);
    expect(matchesServiceQuery(manikura, "cz", "MANIKÚRA")).toBe(true);
  });

  it("searches the category and the description too", () => {
    expect(matchesServiceQuery(manikura, "cz", "ruce")).toBe(true);
    expect(matchesServiceQuery(manikura, "cz", "kuzicku")).toBe(true);
    expect(matchesServiceQuery(manikura, "cz", "pedikura")).toBe(false);
  });

  it("matches everything for an empty query", () => {
    expect(matchesServiceQuery(manikura, "cz", "   ")).toBe(true);
  });
});

describe("getInitialServiceSelection", () => {
  it("selects nothing when the master offers several services", () => {
    expect(getInitialServiceSelection([manicure, pedicure])).toEqual([]);
  });

  it("selects the only service", () => {
    expect(getInitialServiceSelection([manicure])).toEqual(["manicure"]);
  });
});
