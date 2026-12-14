import { describe, expect, it } from "vitest";
import {
  sumExpectedRevenueByCurrency,
  sumReceivedRevenueByCurrency,
} from "./todayRevenue";

describe("sumReceivedRevenueByCurrency", () => {
  it("starts empty and counts only saved payments for completed appointments", () => {
    expect(sumReceivedRevenueByCurrency([])).toEqual({});
    expect(
      sumReceivedRevenueByCurrency([
        { currency: "CZK", paid_amount: 0, status: "confirmed" },
        { currency: "CZK", paid_amount: 0, status: "completed" },
        { currency: "CZK", paid_amount: 1222, status: "completed" },
        { currency: "EUR", paid_amount: 300, status: "confirmed" },
        { currency: "CZK", paid_amount: 800, status: "cancelled_by_master" },
        { currency: "CZK", paid_amount: 900, status: "no_show" },
      ]),
    ).toEqual({ CZK: 1222 });
  });

  it("keeps fractional payments precise and separates currencies", () => {
    expect(
      sumReceivedRevenueByCurrency([
        { currency: "CZK", paid_amount: 0.1, status: "completed" },
        { currency: "CZK", paid_amount: 0.2, status: "completed" },
        { currency: "EUR", paid_amount: 0.25, status: "completed" },
      ]),
    ).toEqual({ CZK: 0.3, EUR: 0.25 });
  });
});

describe("sumExpectedRevenueByCurrency", () => {
  it("adds upcoming booked prices to payments of completed visits", () => {
    expect(sumExpectedRevenueByCurrency([])).toEqual({});
    expect(
      sumExpectedRevenueByCurrency([
        {
          currency: "CZK",
          paid_amount: 0,
          price_amount: 900,
          status: "pending",
        },
        {
          currency: "czk",
          paid_amount: 0,
          price_amount: 1500,
          status: "confirmed",
        },
        {
          currency: "CZK",
          paid_amount: 1200,
          price_amount: 1500,
          status: "completed",
        },
        {
          currency: "CZK",
          paid_amount: 0,
          price_amount: 800,
          status: "cancelled_by_master",
        },
        {
          currency: "CZK",
          paid_amount: 0,
          price_amount: 700,
          status: "no_show",
        },
        {
          currency: "EUR",
          paid_amount: 0,
          price_amount: 40,
          status: "confirmed",
        },
      ]),
    ).toEqual({ CZK: 3600, EUR: 40 });
  });

  it("shows the whole day's forecast in the morning before anything is paid", () => {
    const morning = [
      {
        currency: "CZK",
        paid_amount: 0,
        price_amount: 0.1,
        status: "confirmed",
      },
      {
        currency: "CZK",
        paid_amount: 0,
        price_amount: 0.2,
        status: "confirmed",
      },
    ] as const;
    expect(sumExpectedRevenueByCurrency(morning)).toEqual({ CZK: 0.3 });
    expect(sumReceivedRevenueByCurrency(morning)).toEqual({});
  });
});
