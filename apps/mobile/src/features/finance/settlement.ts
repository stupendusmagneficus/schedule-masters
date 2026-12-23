import {
  type DiscountUnit,
  getDiscountedPrice,
  parseVisitDiscount,
  type VisitDiscount,
} from "../appointments/visitDiscount";
import { parseAppointmentPayment } from "./appointmentPayment";
import { remainingAmount } from "./appointmentPayments";

export type DiscountDraft = {
  readonly unit: DiscountUnit;
  readonly value: string;
};

/** What the master typed; a null amount follows the price and the discount. */
export type SettlementDraft = {
  readonly amount: string | null;
  readonly discount: DiscountDraft;
};

export type SettlementVisit = {
  readonly listPrice: number;
  readonly paidAmount: number;
};

export type SettlementView = {
  /** Text of the amount field. */
  readonly amount: string;
  /** The difference that becomes a discount instead of a debt; 0 if none. */
  readonly automaticDiscount: number;
  /** The discount fields: typed, or computed from a smaller amount. */
  readonly discount: DiscountDraft;
} & (
  | { readonly error: "amount" | "discount" }
  | {
      readonly error: null;
      readonly settlement: {
        readonly amount: number;
        readonly discount: VisitDiscount;
      };
    }
);

/**
 * The saved discount as a starting point. Once something was paid, an amount
 * discount only covered the difference, so another payment starts without it.
 */
export function createSettlementDraft(
  saved: DiscountDraft,
  paidAmount: number,
): SettlementDraft {
  return {
    amount: null,
    discount:
      paidAmount > 0 && saved.unit === "amount"
        ? { unit: "percent", value: "" }
        : saved,
  };
}

/** Links the discount and the amount, as the closing form shows them. */
export function getSettlementView(
  draft: SettlementDraft,
  { listPrice, paidAmount }: SettlementVisit,
): SettlementView {
  const parsed = parseVisitDiscount(
    draft.discount.value,
    draft.discount.unit,
    listPrice,
  );
  if (!parsed.valid) {
    return {
      amount: draft.amount ?? "",
      automaticDiscount: 0,
      discount: draft.discount,
      error: "discount",
    };
  }
  const price = getDiscountedPrice(listPrice, parsed.discount);
  const amountText = draft.amount ?? String(remainingAmount(price, paidAmount));
  const amount = parseAppointmentPayment(amountText);
  if (amount === null) {
    return {
      amount: amountText,
      automaticDiscount: 0,
      discount: draft.discount,
      error: "amount",
    };
  }
  const total = Math.round((paidAmount + amount) * 100) / 100;
  if (total >= price) {
    return {
      amount: amountText,
      automaticDiscount: 0,
      discount: draft.discount,
      error: null,
      settlement: { amount, discount: parsed.discount },
    };
  }
  const difference = remainingAmount(listPrice, total);
  return {
    amount: amountText,
    automaticDiscount: difference,
    discount: { unit: "amount", value: String(difference) },
    error: null,
    settlement: { amount, discount: { unit: "amount", value: difference } },
  };
}

/** Nothing left to pay: the visit is paid, or its discount is 100 %. */
export function isVisitSettled(visit: {
  readonly listPrice: number;
  readonly paidAmount: number;
  readonly price: number;
}): boolean {
  return visit.paidAmount > 0
    ? visit.paidAmount >= visit.price
    : visit.price === 0 && visit.listPrice > 0;
}
