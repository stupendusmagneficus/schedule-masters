import type { MasterAppointment } from "../appointments/manualBooking";

type PaidAppointment = Pick<
  MasterAppointment,
  "currency" | "paid_amount" | "status"
>;

type PricedAppointment = PaidAppointment &
  Pick<MasterAppointment, "price_amount">;

export function sumReceivedRevenueByCurrency(
  appointments: readonly PaidAppointment[],
): Readonly<Record<string, number>> {
  const centsByCurrency: Record<string, number> = {};

  for (const appointment of appointments) {
    if (appointment.status !== "completed") continue;

    const currency = appointment.currency.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) continue;

    centsByCurrency[currency] ??= 0;
    const paidAmount = Number(appointment.paid_amount);
    if (Number.isFinite(paidAmount)) {
      centsByCurrency[currency] += Math.round(paidAmount * 100);
    }
  }

  return Object.fromEntries(
    Object.entries(centsByCurrency)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([currency, cents]) => [currency, cents / 100]),
  );
}

/**
 * What the day should bring: payments already saved on completed visits plus
 * the booked price of visits still to come (pending or confirmed). Cancelled
 * and no-show visits bring nothing.
 */
export function sumExpectedRevenueByCurrency(
  appointments: readonly PricedAppointment[],
): Readonly<Record<string, number>> {
  const centsByCurrency: Record<string, number> = {};

  for (const appointment of appointments) {
    const amount =
      appointment.status === "completed"
        ? appointment.paid_amount
        : appointment.status === "pending" || appointment.status === "confirmed"
          ? appointment.price_amount
          : null;
    if (amount === null) continue;

    const currency = appointment.currency.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) continue;

    centsByCurrency[currency] ??= 0;
    const value = Number(amount);
    if (Number.isFinite(value)) {
      centsByCurrency[currency] += Math.round(value * 100);
    }
  }

  return Object.fromEntries(
    Object.entries(centsByCurrency)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([currency, cents]) => [currency, cents / 100]),
  );
}
