import { describe, expect, it, vi } from "vitest";
import {
  checkoutMasterAppointment,
  getPaidForServices,
  parsePaymentChange,
  parsePaymentList,
  toPaymentListEntries,
} from "./appointmentPayments";

const cash = {
  id: "p1",
  appointmentId: "a1",
  amount: 500,
  tipAmount: 0,
  currency: "CZK",
  method: "cash",
  paidAt: "2026-12-15T10:00:00+00:00",
  voidsPaymentId: null,
  eet: null,
};

describe("checkoutMasterAppointment", () => {
  it("sends each service, the tip and a method only when paid", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: {
        discountPercent: null,
        listPriceAmount: 500,
        paidAmount: 550,
        payment: null,
        priceAmount: 500,
        serviceName: "Manicure",
      },
      error: null,
    });
    const client = { rpc } as unknown as Parameters<
      typeof checkoutMasterAppointment
    >[0];
    const line = {
      durationMinutes: 60,
      key: "saved-1",
      name: "Manicure",
      position: 1,
      price: { listPrice: 600, price: 500 },
      serviceId: "s1",
    };
    await checkoutMasterAppointment(
      client,
      "a1",
      { amount: 550, discount: 100, lines: [line], tip: 50 },
      "card",
    );
    await checkoutMasterAppointment(
      client,
      "a1",
      { amount: 0, discount: 100, lines: [line], tip: 0 },
      "cash",
    );
    const p_lines = [
      { listPrice: 600, position: 1, price: 500, serviceId: "s1" },
    ];
    expect(rpc.mock.calls.map((call) => call[1])).toEqual([
      {
        p_amount: 550,
        p_appointment_id: "a1",
        p_lines,
        p_method: "card",
        p_tip_amount: 50,
      },
      { p_amount: 0, p_appointment_id: "a1", p_lines, p_tip_amount: 0 },
    ]);
  });
});

describe("appointment payments", () => {
  it("parses a recorded payment with the new total", () => {
    const state = {
      discountPercent: null,
      listPriceAmount: 600,
      paidAmount: 500,
      priceAmount: 500,
      serviceName: "Manicure",
    };
    expect(parsePaymentChange({ ...state, payment: cash })).toEqual({
      ...state,
      payment: cash,
    });
    expect(parsePaymentChange({ ...state, payment: null }).payment).toBeNull();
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

  it("leaves tips out of what was paid for the services", () => {
    const tipped = { ...cash, amount: 550, tipAmount: 50 };
    const cancelled = { ...cash, id: "p2", amount: 100, tipAmount: 100 };
    const cancellation = {
      ...cancelled,
      amount: -100,
      id: "p3",
      tipAmount: -100,
      voidsPaymentId: "p2",
    };
    const entries = toPaymentListEntries(
      parsePaymentList([tipped, cancelled, cancellation]),
    );
    expect(getPaidForServices(550, entries)).toBe(500);
    expect(getPaidForServices(0, [])).toBe(0);
  });
});
