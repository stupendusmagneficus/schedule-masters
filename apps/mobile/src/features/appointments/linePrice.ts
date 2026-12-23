import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";

import { parsePriceInput } from "./bookingPrice";

/** Raw text of the three linked fields of a service line. */
export type LinePriceDraft = {
  readonly percent: string;
  readonly price: string;
  readonly total: string;
};

/** A line's price before its discount and what the client pays for it. */
export type LinePrice = {
  readonly listPrice: number;
  readonly price: number;
};

/** Discount of a line in percent, at most 2 decimals; 0 without a discount. */
export function getLineDiscountPercent({
  listPrice,
  price,
}: LinePrice): number {
  if (listPrice <= 0 || price >= listPrice) return 0;
  return Math.round(((listPrice - price) / listPrice) * 10_000) / 100;
}

export function toLinePriceDraft(line: LinePrice): LinePriceDraft {
  const percent = getLineDiscountPercent(line);
  return {
    percent: percent ? String(percent) : "",
    price: String(line.listPrice),
    total: String(line.price),
  };
}

function parsePercent(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  if (!normalized) return 0;
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(normalized)) return null;
  const percent = Number(normalized);
  return percent <= 100 ? percent : null;
}

/**
 * Applies one edited field and recomputes the linked one: price and percent
 * set the total, the total sets the percent. `line` is null while the fields
 * do not make a valid price.
 */
export function editLinePriceDraft(
  current: LinePriceDraft,
  field: keyof LinePriceDraft,
  value: string,
): { readonly draft: LinePriceDraft; readonly line: LinePrice | null } {
  const draft = { ...current, [field]: value };
  const listPrice = parsePriceInput(draft.price);
  if (listPrice === null) return { draft, line: null };

  if (field === "total") {
    const price = parsePriceInput(value);
    if (price === null || price > listPrice) return { draft, line: null };
    const line = { listPrice, price };
    return {
      draft: { ...draft, percent: toLinePriceDraft(line).percent },
      line,
    };
  }

  const percent = parsePercent(draft.percent);
  if (percent === null) return { draft, line: null };
  const price =
    Math.round((Math.round(listPrice * 100) * (100 - percent)) / 100) / 100;
  return {
    draft: { ...draft, total: String(price) },
    line: { listPrice, price },
  };
}

/** Records the prices before discount on visits that were just saved. */
export async function saveLineListPrices(
  client: SupabaseClient<Database>,
  workspaceId: string,
  appointmentIds: readonly string[],
  listPrices: readonly number[],
): Promise<void> {
  const { error } = await client.rpc(
    "set_master_appointment_line_list_prices",
    {
      p_appointment_ids: [...appointmentIds],
      p_list_prices: [...listPrices],
      p_workspace_id: workspaceId,
    },
  );
  if (error) throw new Error(error.message);
}
