import { describe, expect, it } from "vitest";

import type { AppointmentServiceLine } from "../appointments/editAppointmentServices";
import {
  createCheckoutLines,
  getCheckoutView,
  isVisitSettled,
} from "./checkout";

const saved = (
  priceAmount: number,
  listPriceAmount: number | null = null,
): AppointmentServiceLine => ({
  durationMinutes: 60,
  listPriceAmount,
  priceAmount,
  serviceId: "service",
  serviceName: "Service",
});
const open = { discountPercent: null, paidForServices: 0 };
const manicure = createCheckoutLines([saved(1400)], { ...open, price: 1400 });
const two = createCheckoutLines([saved(1300, 1400), saved(500)], {
  ...open,
  price: 1800,
});
const prices = (lines: ReturnType<typeof createCheckoutLines>) =>
  lines.map((line) => line.price);

describe("createCheckoutLines", () => {
  it("keeps the price and the discount of each service", () => {
    expect(two.map((line) => line.position)).toEqual([1, 2]);
    expect(prices(two)).toEqual([
      { listPrice: 1400, price: 1300 },
      { listPrice: 500, price: 500 },
    ]);
  });

  it("spreads a discount of the whole visit exactly to a cent", () => {
    const thirds = [saved(100), saved(100), saved(100)];
    const spread = prices(createCheckoutLines(thirds, { ...open, price: 200 }));
    expect(spread.map((line) => line.price)).toEqual([66.67, 66.66, 66.67]);
    expect(spread.every((line) => line.listPrice === 100)).toBe(true);
    expect(
      prices(
        createCheckoutLines([saved(1400)], {
          discountPercent: 10,
          paidForServices: 1260,
          price: 1260,
        }),
      ),
    ).toEqual([{ listPrice: 1400, price: 1260 }]);
  });

  it("drops the discount that only covered an earlier payment", () => {
    const lines = createCheckoutLines([saved(1400)], {
      discountPercent: null,
      paidForServices: 700,
      price: 700,
    });
    expect(prices(lines)).toEqual([{ listPrice: 1400, price: 1400 }]);
    expect(getCheckoutView({ amount: null, lines, tip: "" }, 700).amount).toBe(
      "700",
    );
  });
});

describe("getCheckoutView", () => {
  it("adds the services and the tip up", () => {
    expect(
      getCheckoutView({ amount: null, lines: two, tip: "100" }, 0),
    ).toEqual({
      amount: "1900",
      automaticDiscount: 0,
      automaticTip: 0,
      checkout: { amount: 1900, discount: 100, lines: two, tip: 100 },
      discountTotal: 100,
      error: null,
      listTotal: 1900,
    });
  });

  it("turns a smaller amount into a discount instead of a debt", () => {
    const view = (amount: string, tip = "") =>
      getCheckoutView({ amount, lines: manicure, tip }, 0);
    expect(view("1300")).toMatchObject({
      automaticDiscount: 100,
      checkout: { amount: 1300, tip: 0 },
      discountTotal: 100,
    });
    expect(view("1300", "50")).toMatchObject({
      automaticDiscount: 150,
      checkout: { amount: 1300, tip: 50 },
    });
    expect(view("0", "50")).toMatchObject({
      automaticDiscount: 1400,
      checkout: { amount: 0, tip: 0 },
    });
  });

  it("counts what is above the total as a tip", () => {
    expect(
      getCheckoutView({ amount: "1500", lines: manicure, tip: "" }, 0),
    ).toMatchObject({
      automaticTip: 100,
      checkout: { amount: 1500, tip: 100 },
    });
  });

  it("asks only for the rest after an earlier payment", () => {
    const later = (tip: string) =>
      getCheckoutView({ amount: null, lines: manicure, tip }, 1400).amount;
    expect(later("")).toBe("0");
    expect(later("100")).toBe("100");
  });

  it("reports a wrong amount or tip", () => {
    const error = (amount: string | null, tip: string) =>
      getCheckoutView({ amount, lines: manicure, tip }, 0);
    expect(error("", "")).toMatchObject({ checkout: null, error: "amount" });
    expect(error(null, "-5")).toMatchObject({ checkout: null, error: "tip" });
  });
});

describe("isVisitSettled", () => {
  it("needs a completed visit with its services paid", () => {
    const settled = (paidForServices: number, price: number) =>
      isVisitSettled({ isCompleted: true, paidForServices, price });
    expect(settled(1300, 1300)).toBe(true);
    expect(settled(0, 0)).toBe(true);
    expect(settled(700, 1400)).toBe(false);
    expect(
      isVisitSettled({ isCompleted: false, paidForServices: 0, price: 0 }),
    ).toBe(false);
  });
});
