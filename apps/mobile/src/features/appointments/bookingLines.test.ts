import { describe, expect, it } from "vitest";

import {
  buildDurationMinutes,
  buildListPriceAmounts,
  buildPriceAmounts,
  countLinesOfService,
  createBookingLine,
  getDurationOverride,
  moveBookingLine,
  removeBookingLine,
  removeLastLineOfService,
  resolveBookingLines,
  setBookingLineDuration,
  setBookingLinePrice,
} from "./bookingLines";

const services = [
  { duration_minutes: 60, id: "manicure", price_amount: 1200 },
  { duration_minutes: 60, id: "design", price_amount: 300 },
];
const first = createBookingLine("manicure");
const design = createBookingLine("design");
const second = createBookingLine("manicure");
const lines = [first, design, second];

describe("booking lines", () => {
  it("changes the price of one copy of a repeated service only", () => {
    const changed = resolveBookingLines(
      setBookingLinePrice(lines, second.key, { listPrice: 1200, price: 600 }),
      services,
    );
    expect(changed.map(({ price }) => price.price)).toEqual([1200, 300, 600]);
    expect(buildPriceAmounts(changed)).toEqual([1200, 300, 600]);
    expect(buildListPriceAmounts(changed)).toEqual([1200, 300, 1200]);
  });

  it("keeps each copy's price when the lines move or one is removed", () => {
    const priced = setBookingLinePrice(lines, first.key, {
      listPrice: 900,
      price: 900,
    });
    const prices = (next: typeof lines) =>
      resolveBookingLines(next, services).map(({ price }) => price.price);
    expect(prices(moveBookingLine(priced, first.key, 1))).toEqual([
      300, 900, 1200,
    ]);
    expect(prices(removeBookingLine(priced, first.key))).toEqual([300, 1200]);
    expect(prices(removeLastLineOfService(priced, "manicure"))).toEqual([
      900, 300,
    ]);
  });

  it("ignores a move over the edge and an unknown service", () => {
    expect(moveBookingLine(lines, first.key, -1)).toEqual(lines);
    expect(moveBookingLine(lines, second.key, 1)).toEqual(lines);
    expect(removeLastLineOfService(lines, "gone")).toEqual(lines);
    expect(countLinesOfService(lines, "manicure")).toBe(2);
  });

  it("sends no prices for catalog prices and leaves out gone services", () => {
    const resolved = resolveBookingLines(
      [...lines, createBookingLine("gone")],
      services,
    );
    expect(resolved).toHaveLength(3);
    expect(buildPriceAmounts(resolved)).toBeUndefined();
    expect(buildListPriceAmounts(resolved)).toBeUndefined();
  });

  it("changes the duration of one copy of a repeated service only", () => {
    const changed = resolveBookingLines(
      setBookingLineDuration(lines, second.key, 0),
      services,
    );
    expect(buildDurationMinutes(changed)).toEqual([60, 60, 0]);
    expect(getDurationOverride(changed)).toBe(120);
  });

  it("sends no durations when all are catalog durations", () => {
    const same = resolveBookingLines(
      setBookingLineDuration(lines, first.key, 60),
      services,
    );
    expect(buildDurationMinutes(same)).toBeUndefined();
    expect(getDurationOverride(same)).toBeUndefined();
  });
});
