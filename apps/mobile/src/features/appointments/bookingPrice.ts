/** Largest price a master can set for one service line (matches the RPC). */
export const BOOKING_MAX_LINE_PRICE = 1_000_000;

export type BookingPriceBreakdown = {
  readonly discountAmount: number;
  readonly discountPercent: number;
  readonly finalTotal: number;
  readonly listTotal: number;
};

/**
 * Mirrors the server: final = round(sum(lines) * (100 - discount) / 100, 2).
 * Works in whole cents so floating point drift never shows up in a total.
 */
export function computeBookingPrice(
  linePrices: readonly number[],
  discountPercent: number | null,
): BookingPriceBreakdown {
  const percent = discountPercent ?? 0;
  const listCents = linePrices.reduce(
    (total, price) => total + Math.round(price * 100),
    0,
  );
  const finalCents = Math.floor((listCents * (100 - percent) + 50) / 100);
  return {
    discountAmount: (listCents - finalCents) / 100,
    discountPercent: percent,
    finalTotal: finalCents / 100,
    listTotal: listCents / 100,
  };
}

/** Parses a price field ("1 200,50"); null when empty, negative or too big. */
export function parsePriceInput(value: string): number | null {
  const normalized = value.replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const amount = Number(normalized);
  return amount <= BOOKING_MAX_LINE_PRICE ? amount : null;
}

/** Empty means no discount (null); anything other than 0-100 is invalid. */
export function parseDiscountInput(value: string):
  | { readonly valid: true; readonly percent: number | null }
  | {
      readonly valid: false;
    } {
  const trimmed = value.trim();
  if (!trimmed) return { percent: null, valid: true };
  if (!/^\d{1,3}$/.test(trimmed)) return { valid: false };
  const percent = Number(trimmed);
  return percent <= 100 ? { percent, valid: true } : { valid: false };
}

/** Catalog price unless the master overrode it for this booking. */
export function resolveLinePrice(
  service: { readonly id: string; readonly price_amount: number },
  overrides: Readonly<Record<string, number>>,
): number {
  return overrides[service.id] ?? service.price_amount;
}

/** Final line prices in booking order, or undefined when nothing changed. */
export function buildPriceAmounts(
  services: readonly { readonly id: string; readonly price_amount: number }[],
  overrides: Readonly<Record<string, number>>,
): number[] | undefined {
  if (!services.some((service) => overrides[service.id] !== undefined)) {
    return undefined;
  }
  return services.map((service) => resolveLinePrice(service, overrides));
}

/** "−10 %" (a no-break space before % outside English, as in cs/sk/ru/uk). */
export function formatDiscountPercent(percent: number, locale: string): string {
  return locale === "en"
    ? `−${percent}%`
    : `−${String(percent).replace(".", ",")}\u00a0%`;
}

/**
 * Original price to show struck through next to a discounted appointment,
 * with its percent. A discount given as an amount has no percent: the
 * difference between the two prices is the discount.
 */
export function getAppointmentDiscount(appointment: {
  readonly discount_percent?: number | null;
  readonly list_price_amount?: number | null;
  readonly price_amount?: number | null;
}): {
  readonly amount: number;
  readonly originalAmount: number;
  readonly percent: number | null;
} | null {
  const percent = appointment.discount_percent;
  const original = appointment.list_price_amount;
  if (original === null || original === undefined) return null;
  const originalAmount = Number(original);
  const price = appointment.price_amount;
  const amount =
    price === null || price === undefined
      ? 0
      : Math.round((originalAmount - Number(price)) * 100) / 100;
  if (percent) return { amount, originalAmount, percent };
  return amount > 0 ? { amount, originalAmount, percent: null } : null;
}
