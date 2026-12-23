import type { AppointmentServiceLine } from "../appointments/editAppointmentServices";
import type { LinePrice } from "../appointments/linePrice";
import { parseAppointmentPayment } from "./appointmentPayment";

/** A service on the payment screen: one of the visit, or one just added. */
export type CheckoutLine = {
  readonly durationMinutes: number;
  /** Identity of the line on this screen; not stored. */
  readonly key: string;
  readonly name: string;
  /** Place in the saved visit; null for a service added while paying. */
  readonly position: number | null;
  readonly price: LinePrice;
  readonly serviceId: string | null;
};

/** What the master typed; a null amount follows the services and the tip. */
export type CheckoutDraft = {
  readonly amount: string | null;
  readonly lines: readonly CheckoutLine[];
  readonly tip: string;
};

export type VisitCheckout = {
  /** Everything received now, the tip included. */
  readonly amount: number;
  /** Discount of all services, the automatic one included. */
  readonly discount: number;
  readonly lines: readonly CheckoutLine[];
  readonly tip: number;
};

export type CheckoutView = {
  /** Text of the amount field. */
  readonly amount: string;
  /** The difference that becomes a discount instead of a debt; 0 if none. */
  readonly automaticDiscount: number;
  /** What was received above the total and counts as a tip; 0 if none. */
  readonly automaticTip: number;
  /** Discount of all services, the automatic one included. */
  readonly discountTotal: number;
  readonly error: "amount" | "tip" | null;
  /** Services before any discount. */
  readonly listTotal: number;
  /** What to save; null while a field is wrong. */
  readonly checkout: VisitCheckout | null;
};

const toCents = (value: number) => Math.round(value * 100);

function sumCents(values: readonly number[]): number {
  return values.reduce((total, value) => total + toCents(value), 0);
}

/**
 * The saved services with what they cost now. A discount on the whole visit
 * is spread over them, because this screen has a discount per service. Once
 * something was paid, an amount discount only covered the difference, so the
 * next payment starts without it.
 */
export function createCheckoutLines(
  saved: readonly AppointmentServiceLine[],
  visit: {
    readonly discountPercent: number | null;
    readonly paidForServices: number;
    readonly price: number;
  },
): CheckoutLine[] {
  const total = sumCents(saved.map((line) => line.priceAmount));
  const target = toCents(visit.price);
  const spread =
    target < total &&
    (visit.discountPercent !== null || visit.paidForServices <= 0);
  let before = 0;
  return saved.map((line, index) => {
    // Rounding the running total keeps the sum exact to a cent.
    const start = before;
    before += toCents(line.priceAmount);
    const price = spread
      ? Math.round((before * target) / total) -
        Math.round((start * target) / total)
      : toCents(line.priceAmount);
    return {
      durationMinutes: line.durationMinutes,
      key: `saved-${index + 1}`,
      name: line.serviceName,
      position: index + 1,
      price: {
        listPrice: line.listPriceAmount ?? line.priceAmount,
        price: price / 100,
      },
      serviceId: line.serviceId,
    };
  });
}

/** Links the services, the tip and the amount as the payment form shows. */
export function getCheckoutView(
  draft: CheckoutDraft,
  paidForServices: number,
): CheckoutView {
  const services = sumCents(draft.lines.map((line) => line.price.price));
  const list = sumCents(draft.lines.map((line) => line.price.listPrice));
  const toPay = Math.max(0, services - toCents(paidForServices));
  const typedTip = draft.tip.trim() ? parseAppointmentPayment(draft.tip) : 0;
  const invalid = (error: "amount" | "tip"): CheckoutView => ({
    amount: draft.amount ?? "",
    automaticDiscount: 0,
    automaticTip: 0,
    checkout: null,
    discountTotal: (list - services) / 100,
    error,
    listTotal: list / 100,
  });
  if (typedTip === null) return invalid("tip");
  const due = toPay + toCents(typedTip);
  const amountText = draft.amount ?? String(due / 100);
  const parsedAmount = parseAppointmentPayment(amountText);
  if (parsedAmount === null) return invalid("amount");
  const amount = toCents(parsedAmount);
  const automaticTip = Math.max(0, amount - due);
  const tip = Math.min(amount, toCents(typedTip) + automaticTip);
  const automaticDiscount = Math.max(0, toPay - (amount - tip));
  const discountTotal = (list - services + automaticDiscount) / 100;
  return {
    amount: amountText,
    automaticDiscount: automaticDiscount / 100,
    automaticTip: automaticTip / 100,
    checkout: {
      amount: amount / 100,
      discount: discountTotal,
      lines: draft.lines,
      tip: tip / 100,
    },
    discountTotal,
    error: null,
    listTotal: list / 100,
  };
}

/** A completed visit with nothing left to pay. */
export function isVisitSettled(visit: {
  readonly isCompleted: boolean;
  readonly paidForServices: number;
  readonly price: number;
}): boolean {
  return visit.isCompleted && visit.paidForServices >= visit.price;
}
