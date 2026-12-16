import { describe, expect, it } from "vitest";
import {
  parsePaymentChange,
  parsePaymentList,
  remainingAmount,
  toPaymentListEntries,
} from "./appointmentPayments";

const cash = {
  id: "p1",
  appointmentId: "a1",
  amount: 500,
  currency: "CZK",
  method: "cash",
  paidAt: "2026-12-15T10:00:00+00:00",
  voidsPaymentId: null,
  eet: null,
};

describe("appointment payments", () => {
  it("parses a recorded payment with the new total", () => {
    expect(parsePaymentChange({ payment: cash, paidAmount: 500 })).toEqual({
      payment: cash,
      paidAmount: 500,
    });
  });

  it("rejects an unknown method or a missing total", () => {
    expect(() =>
      parsePaymentChange({
        payment: { ...cash, method: "bitcoin" },
        paidAmount: 500,
      }),
    ).toThrow();
    expect(() => parsePaymentChange({ payment: cash })).toThrow();
    expect(() => parsePaymentList({})).toThrow();
  });

  it("reads the EET state of a registered payment", () => {
    const [payment] = parsePaymentList([
      { ...cash, eet: { status: "confirmed", pok: "abc-ff", errorCode: null } },
    ]);
    expect(payment.eet).toEqual({
      errorCode: null,
      pok: "abc-ff",
      status: "confirmed",
    });
  });

  it("lists positive payments and marks the cancelled ones", () => {
    const card = { ...cash, id: "p2", method: "card", amount: 300 };
    const cancellation = {
      ...cash,
      id: "p3",
      amount: -500,
      voidsPaymentId: "p1",
    };
    const entries = toPaymentListEntries(
      parsePaymentList([cash, card, cancellation]),
    );
    expect(entries.map(({ id, voided }) => [id, voided])).toEqual([
      ["p1", true],
      ["p2", false],
    ]);
  });

  it("computes what is still due without going negative", () => {
    expect(remainingAmount(1200, 450.5)).toBe(749.5);
    expect(remainingAmount(1200, 1300)).toBe(0);
    expect(remainingAmount(0.3, 0.1)).toBe(0.2);
  });
});
