import { describe, expect, it } from "vitest";
import {
  buildPriceAmounts,
  computeBookingPrice,
  formatDiscountPercent,
  getAppointmentDiscount,
  parseDiscountInput,
  parsePriceInput,
  resolveLinePrice,
} from "./bookingPrice";

describe("computeBookingPrice", () => {
  it("sums lines without a discount", () => {
    expect(computeBookingPrice([800, 333.33], null)).toEqual({
      discountAmount: 0,
      discountPercent: 0,
      finalTotal: 1133.33,
      listTotal: 1133.33,
    });
  });

  it("applies a percentage to the whole booking and rounds to cents", () => {
    expect(computeBookingPrice([800, 333.33], 10)).toMatchObject({
      discountAmount: 113.33,
      finalTotal: 1020,
      listTotal: 1133.33,
    });
    // 0.5 cent rounds up, like numeric round() on the server.
    expect(computeBookingPrice([10.05], 50).finalTotal).toBe(5.03);
  });

  it("handles 0%, 100% and an empty booking", () => {
    expect(computeBookingPrice([500], 0).finalTotal).toBe(500);
    expect(computeBookingPrice([500, 250], 100).finalTotal).toBe(0);
    expect(computeBookingPrice([], 20).finalTotal).toBe(0);
  });

  it("is free of floating point drift", () => {
    expect(computeBookingPrice([0.1, 0.2], null).listTotal).toBe(0.3);
  });
});

describe("parsePriceInput", () => {
  it("accepts comma and dot decimals and spaces", () => {
    expect(parsePriceInput("1 200,5")).toBe(1200.5);
    expect(parsePriceInput("0")).toBe(0);
    expect(parsePriceInput("99.99")).toBe(99.99);
  });

  it("rejects empty, negative, 3 decimals, text and too large values", () => {
    for (const value of ["", "-1", "1.005", "abc", "1000000.01", "1,2,3"]) {
      expect(parsePriceInput(value), value).toBeNull();
    }
    expect(parsePriceInput("1000000")).toBe(1_000_000);
  });
});

describe("parseDiscountInput", () => {
  it("treats empty as no discount", () => {
    expect(parseDiscountInput("  ")).toEqual({ percent: null, valid: true });
  });

  it("accepts integers 0-100 only", () => {
    expect(parseDiscountInput("10")).toEqual({ percent: 10, valid: true });
    expect(parseDiscountInput("100")).toEqual({ percent: 100, valid: true });
    for (const value of ["101", "-5", "7.5", "1e1", "abc"]) {
      expect(parseDiscountInput(value).valid, value).toBe(false);
    }
  });
});

describe("price overrides", () => {
  const services = [
    { id: "a", price_amount: 1000 },
    { id: "b", price_amount: 300 },
  ];

  it("falls back to the catalog price", () => {
    expect(resolveLinePrice(services[0], { b: 1 })).toBe(1000);
    expect(resolveLinePrice(services[1], { b: 1 })).toBe(1);
  });

  it("only sends a price list when something was overridden", () => {
    expect(buildPriceAmounts(services, {})).toBeUndefined();
    expect(buildPriceAmounts(services, { b: 250 })).toEqual([1000, 250]);
    // An override of a service that is no longer selected is ignored.
    expect(buildPriceAmounts([services[0]], { b: 250 })).toBeUndefined();
  });
});

describe("formatDiscountPercent", () => {
  it("uses a real minus sign and the locale's percent spacing", () => {
    expect(formatDiscountPercent(10, "en")).toBe("−10%");
    expect(formatDiscountPercent(10, "cz")).toBe("−10 %");
  });
});

describe("getAppointmentDiscount", () => {
  it("returns the original price only for discounted appointments", () => {
    expect(
      getAppointmentDiscount({
        discount_percent: 10,
        list_price_amount: 1000,
        price_amount: 900,
      }),
    ).toEqual({ amount: 100, originalAmount: 1000, percent: 10 });
    expect(getAppointmentDiscount({})).toBeNull();
    expect(
      getAppointmentDiscount({ discount_percent: null, list_price_amount: 5 }),
    ).toBeNull();
    expect(
      getAppointmentDiscount({ discount_percent: 10, list_price_amount: null }),
    ).toBeNull();
  });

  it("shows a discount given as an amount without a percent", () => {
    expect(
      getAppointmentDiscount({
        discount_percent: null,
        list_price_amount: 1500,
        price_amount: 1300,
      }),
    ).toEqual({ amount: 200, originalAmount: 1500, percent: null });
    expect(
      getAppointmentDiscount({
        discount_percent: null,
        list_price_amount: 1500,
        price_amount: 1500,
      }),
    ).toBeNull();
  });
});
