import { describe, expect, it } from "vitest";

import {
  createSettlementDraft,
  getSettlementView,
  isVisitSettled,
} from "./settlement";

const none = { unit: "percent", value: "" } as const;
const visit = { listPrice: 1400, paidAmount: 0 };

describe("getSettlementView", () => {
  it("offers the full price first", () => {
    expect(
      getSettlementView(createSettlementDraft(none, 0), visit),
    ).toMatchObject({
      amount: "1400",
      error: null,
      settlement: { amount: 1400, discount: null },
    });
  });

  it("lowers the amount by the discount, down to 0 at 100 %", () => {
    const view = (value: string) =>
      getSettlementView(
        { amount: null, discount: { unit: "percent", value } },
        visit,
      );
    expect(view("10")).toMatchObject({
      amount: "1260",
      settlement: { amount: 1260, discount: { unit: "percent", value: 10 } },
    });
    expect(view("100")).toMatchObject({
      amount: "0",
      error: null,
      settlement: { amount: 0, discount: { unit: "percent", value: 100 } },
    });
  });

  it("turns a smaller amount into a discount instead of a debt", () => {
    expect(
      getSettlementView({ amount: "1300", discount: none }, visit),
    ).toEqual({
      amount: "1300",
      automaticDiscount: 100,
      discount: { unit: "amount", value: "100" },
      error: null,
      settlement: { amount: 1300, discount: { unit: "amount", value: 100 } },
    });
  });

  it("keeps the typed discount when the client leaves a tip", () => {
    const discount = { unit: "percent", value: "10" } as const;
    expect(
      getSettlementView({ amount: "1300", discount }, visit),
    ).toMatchObject({
      automaticDiscount: 0,
      discount,
      settlement: { amount: 1300, discount: { unit: "percent", value: 10 } },
    });
  });

  it("restores the price when a second payment follows", () => {
    const draft = createSettlementDraft({ unit: "amount", value: "700" }, 700);
    expect(
      getSettlementView(draft, { listPrice: 1400, paidAmount: 700 }),
    ).toMatchObject({
      amount: "700",
      settlement: { amount: 700, discount: null },
    });
  });

  it("reports an empty amount and an impossible discount", () => {
    expect(getSettlementView({ amount: "", discount: none }, visit).error).toBe(
      "amount",
    );
    expect(
      getSettlementView(
        { amount: null, discount: { unit: "percent", value: "101" } },
        visit,
      ).error,
    ).toBe("discount");
  });
});

describe("isVisitSettled", () => {
  it("is true for a paid visit and for a full discount", () => {
    const settled = (paidAmount: number, price: number, listPrice = 1400) =>
      isVisitSettled({ listPrice, paidAmount, price });
    expect(settled(1300, 1300)).toBe(true);
    expect(settled(1500, 1400)).toBe(true);
    expect(settled(0, 0)).toBe(true);
    expect(settled(0, 1400)).toBe(false);
    expect(settled(700, 1400)).toBe(false);
  });
});
