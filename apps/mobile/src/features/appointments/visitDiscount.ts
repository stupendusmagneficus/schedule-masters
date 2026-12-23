import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";

import { computeBookingPrice, parsePriceInput } from "./bookingPrice";

export type DiscountUnit = "amount" | "percent";

/** A discount on an existing visit; null removes it. */
export type VisitDiscount =
  | { readonly unit: "amount"; readonly value: number }
  | { readonly unit: "percent"; readonly value: number }
  | null;

export type VisitPrice = {
  readonly discountPercent: number | null;
  readonly listPriceAmount: number;
  readonly priceAmount: number;
};

type ParsedDiscount =
  | { readonly valid: true; readonly discount: VisitDiscount }
  | { readonly valid: false };

/**
 * Reads the discount field. Empty or 0 removes the discount. A percent is a
 * whole number up to 100, an amount cannot exceed the price before discount.
 */
export function parseVisitDiscount(
  value: string,
  unit: DiscountUnit,
  listPrice: number,
): ParsedDiscount {
  const trimmed = value.trim();
  if (!trimmed) return { discount: null, valid: true };
  if (unit === "percent") {
    if (!/^\d{1,3}$/.test(trimmed)) return { valid: false };
    const percent = Number(trimmed);
    if (percent > 100) return { valid: false };
    return {
      discount: percent === 0 ? null : { unit, value: percent },
      valid: true,
    };
  }
  const amount = parsePriceInput(trimmed);
  if (amount === null || amount > listPrice) return { valid: false };
  return {
    discount: amount === 0 ? null : { unit, value: amount },
    valid: true,
  };
}

/** What the visit costs with the discount; mirrors the server rounding. */
export function getDiscountedPrice(
  listPrice: number,
  discount: VisitDiscount,
): number {
  if (discount?.unit === "amount") {
    return Math.round((listPrice - discount.value) * 100) / 100;
  }
  return computeBookingPrice([listPrice], discount?.value ?? null).finalTotal;
}

/** What the discount field shows for a visit's saved price. */
export function getVisitDiscountDraft(visit: {
  readonly discount_percent?: number | null;
  readonly list_price_amount?: number | null;
  readonly price_amount: number;
}): { readonly unit: DiscountUnit; readonly value: string } {
  if (visit.discount_percent) {
    return { unit: "percent", value: String(visit.discount_percent) };
  }
  const list = Number(visit.list_price_amount ?? visit.price_amount);
  const amount = Math.round((list - Number(visit.price_amount)) * 100) / 100;
  return amount > 0
    ? { unit: "amount", value: String(amount) }
    : { unit: "percent", value: "" };
}

export async function setVisitDiscount(
  client: SupabaseClient<Database>,
  workspaceId: string,
  appointmentId: string,
  discount: VisitDiscount,
): Promise<VisitPrice> {
  const { data, error } = await client.rpc("set_master_appointment_discount", {
    p_appointment_id: appointmentId,
    p_workspace_id: workspaceId,
    ...(discount?.unit === "percent"
      ? { p_discount_percent: discount.value }
      : discount?.unit === "amount"
        ? { p_discount_amount: discount.value }
        : {}),
  });
  if (error) throw new Error(error.message);
  const result = data as {
    readonly discountPercent: number | null;
    readonly listPriceAmount: number | string;
    readonly priceAmount: number | string;
  };
  return {
    discountPercent: result.discountPercent ?? null,
    listPriceAmount: Number(result.listPriceAmount),
    priceAmount: Number(result.priceAmount),
  };
}
