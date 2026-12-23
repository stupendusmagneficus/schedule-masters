import { describe, expect, it, vi } from "vitest";

import {
  getDiscountedPrice,
  getVisitDiscountDraft,
  parseVisitDiscount,
  setVisitDiscount,
} from "./visitDiscount";

describe("parseVisitDiscount", () => {
  it("reads a whole percent up to 100", () => {
    expect(parseVisitDiscount("10", "percent", 1500)).toEqual({
      discount: { unit: "percent", value: 10 },
      valid: true,
    });
    expect(parseVisitDiscount("101", "percent", 1500)).toEqual({
      valid: false,
    });
    expect(parseVisitDiscount("2.5", "percent", 1500)).toEqual({
      valid: false,
    });
  });

  it("reads an amount that does not exceed the price", () => {
    expect(parseVisitDiscount("200,50", "amount", 1500)).toEqual({
      discount: { unit: "amount", value: 200.5 },
      valid: true,
    });
    expect(parseVisitDiscount("1600", "amount", 1500)).toEqual({
      valid: false,
    });
  });

  it("treats an empty field or zero as no discount", () => {
    expect(parseVisitDiscount(" ", "amount", 1500)).toEqual({
      discount: null,
      valid: true,
    });
    expect(parseVisitDiscount("0", "percent", 1500)).toEqual({
      discount: null,
      valid: true,
    });
  });
});

describe("getVisitDiscountDraft", () => {
  it("shows a saved percent", () => {
    expect(
      getVisitDiscountDraft({
        discount_percent: 10,
        list_price_amount: 1500,
        price_amount: 1350,
      }),
    ).toEqual({ unit: "percent", value: "10" });
  });

  it("shows an amount discount as the difference to the list price", () => {
    expect(
      getVisitDiscountDraft({
        discount_percent: null,
        list_price_amount: 1500,
        price_amount: 1299.5,
      }),
    ).toEqual({ unit: "amount", value: "200.5" });
  });

  it("starts empty without a discount", () => {
    expect(
      getVisitDiscountDraft({ list_price_amount: null, price_amount: 1500 }),
    ).toEqual({ unit: "percent", value: "" });
  });
});

describe("setVisitDiscount", () => {
  it("sends only the chosen kind of discount and reads the new price", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: {
        discountPercent: null,
        listPriceAmount: "1500",
        priceAmount: "1300",
      },
      error: null,
    });
    const client = { rpc } as unknown as Parameters<typeof setVisitDiscount>[0];

    await expect(
      setVisitDiscount(client, "w", "a", { unit: "amount", value: 200 }),
    ).resolves.toEqual({
      discountPercent: null,
      listPriceAmount: 1500,
      priceAmount: 1300,
    });
    await setVisitDiscount(client, "w", "a", null);
    expect(rpc.mock.calls[0][1]).toEqual({
      p_appointment_id: "a",
      p_discount_amount: 200,
      p_workspace_id: "w",
    });
    expect(rpc.mock.calls[1][1]).toEqual({
      p_appointment_id: "a",
      p_workspace_id: "w",
    });
  });
});

describe("getDiscountedPrice", () => {
  it("applies a percent, an amount or nothing", () => {
    expect(getDiscountedPrice(1500, { unit: "percent", value: 15 })).toBe(1275);
    expect(getDiscountedPrice(1500, { unit: "amount", value: 200 })).toBe(1300);
    expect(getDiscountedPrice(1500, null)).toBe(1500);
  });
});
