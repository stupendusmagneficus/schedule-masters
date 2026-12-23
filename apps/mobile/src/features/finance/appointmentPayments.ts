import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { VisitCheckout } from "./checkout";

type PaymentsClient = SupabaseClient<Database>;

export type PaymentMethod = Database["public"]["Enums"]["payment_method"];

/** Methods a master can pick when accepting a payment. */
export const selectablePaymentMethods = [
  "cash",
  "card",
  "qr",
  "transfer",
] as const satisfies readonly PaymentMethod[];

export type SelectablePaymentMethod = (typeof selectablePaymentMethods)[number];

export type PaymentEet = {
  readonly status: "pending" | "processing" | "confirmed" | "rejected";
  readonly pok: string | null;
  readonly errorCode: number | null;
};

export type AppointmentPayment = {
  readonly id: string;
  readonly appointmentId: string;
  readonly amount: number;
  /** The part of the amount that is a tip; negative on a cancellation. */
  readonly tipAmount: number;
  readonly currency: string;
  readonly method: PaymentMethod;
  readonly paidAt: string;
  readonly voidsPaymentId: string | null;
  /** EET registration of this row, null when it is not registered. */
  readonly eet: PaymentEet | null;
};

const eetStatuses: readonly PaymentEet["status"][] = [
  "pending",
  "processing",
  "confirmed",
  "rejected",
];

function parseEet(value: unknown): PaymentEet | null {
  if (!isRecord(value)) return null;
  const { status, pok, errorCode } = value;
  if (!eetStatuses.includes(status as PaymentEet["status"])) return null;
  return {
    errorCode: typeof errorCode === "number" ? errorCode : null,
    pok: typeof pok === "string" ? pok : null,
    status: status as PaymentEet["status"],
  };
}

/** State of the visit after a payment was accepted or cancelled. */
export type PaymentChange = {
  readonly discountPercent: number | null;
  readonly listPriceAmount: number;
  readonly paidAmount: number;
  /** Null when the visit was closed for 0. */
  readonly payment: AppointmentPayment | null;
  readonly priceAmount: number;
  readonly serviceName: string;
};

/** A positive payment with whether a later row cancelled it. */
export type PaymentListEntry = AppointmentPayment & {
  readonly voided: boolean;
};

const paymentMethods: readonly PaymentMethod[] = [
  ...selectablePaymentMethods,
  "unspecified",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parsePayment(value: unknown): AppointmentPayment {
  if (!isRecord(value)) throw new Error("Payment response is invalid");
  const {
    id,
    appointmentId,
    amount,
    currency,
    method,
    paidAt,
    voidsPaymentId,
  } = value;
  if (
    typeof id !== "string" ||
    typeof appointmentId !== "string" ||
    typeof amount !== "number" ||
    !Number.isFinite(amount) ||
    typeof currency !== "string" ||
    typeof method !== "string" ||
    !paymentMethods.includes(method as PaymentMethod) ||
    typeof paidAt !== "string" ||
    (voidsPaymentId !== null && typeof voidsPaymentId !== "string")
  ) {
    throw new Error("Payment response is invalid");
  }
  return {
    id,
    appointmentId,
    amount,
    currency: currency.trim(),
    method: method as PaymentMethod,
    paidAt,
    // Absent until the backend has tips.
    tipAmount: typeof value.tipAmount === "number" ? value.tipAmount : 0,
    voidsPaymentId,
    eet: parseEet(value.eet),
  };
}

export function parsePaymentChange(value: unknown): PaymentChange {
  if (!isRecord(value)) throw new Error("Payment response is invalid");
  const {
    discountPercent,
    listPriceAmount,
    paidAmount,
    payment = null,
    priceAmount,
    serviceName,
  } = value;
  if (
    typeof paidAmount !== "number" ||
    !Number.isFinite(paidAmount) ||
    typeof priceAmount !== "number" ||
    typeof listPriceAmount !== "number" ||
    typeof serviceName !== "string"
  ) {
    throw new Error("Payment response is invalid");
  }
  return {
    discountPercent:
      typeof discountPercent === "number" ? discountPercent : null,
    listPriceAmount,
    paidAmount,
    payment: payment === null ? null : parsePayment(payment),
    priceAmount,
    serviceName,
  };
}

export function parsePaymentList(value: unknown): AppointmentPayment[] {
  if (!Array.isArray(value)) throw new Error("Payment list is invalid");
  return value.map(parsePayment);
}

/**
 * Positive payments in the order received, each marked when a cancellation
 * row points at it. Cancellation rows themselves are not listed.
 */
export function toPaymentListEntries(
  payments: readonly AppointmentPayment[],
): PaymentListEntry[] {
  const voidedIds = new Set(
    payments.flatMap((payment) =>
      payment.voidsPaymentId ? [payment.voidsPaymentId] : [],
    ),
  );
  return payments
    .filter((payment) => payment.amount > 0)
    .map((payment) => ({ ...payment, voided: voidedIds.has(payment.id) }));
}

/** What was received for the services: everything except the tips. */
export function getPaidForServices(
  paidAmount: number,
  payments: readonly PaymentListEntry[],
): number {
  return (
    Math.round(
      payments.reduce(
        (total, payment) =>
          payment.voided ? total : total - payment.tipAmount,
        paidAmount,
      ) * 100,
    ) / 100
  );
}

export async function listMasterAppointmentPayments(
  client: PaymentsClient,
  appointmentId: string,
): Promise<AppointmentPayment[]> {
  const { data, error } = await client.rpc("list_master_appointment_payments", {
    p_appointment_id: appointmentId,
  });
  if (error) throw new Error(error.message);
  return parsePaymentList(data);
}

/** Saves the services, the payment and the tip, and completes the visit. */
export async function checkoutMasterAppointment(
  client: PaymentsClient,
  appointmentId: string,
  { amount, lines, tip }: VisitCheckout,
  method: SelectablePaymentMethod | null,
): Promise<PaymentChange> {
  const { data, error } = await client.rpc("checkout_master_appointment", {
    p_amount: amount,
    p_appointment_id: appointmentId,
    p_lines: lines.map(({ position, price, serviceId }) => ({
      listPrice: price.listPrice,
      position,
      price: price.price,
      serviceId,
    })),
    p_tip_amount: tip,
    ...(method && amount > 0 ? { p_method: method } : {}),
  });
  if (error) throw new Error(error.message);
  return parsePaymentChange(data);
}

export async function voidMasterAppointmentPayment(
  client: PaymentsClient,
  paymentId: string,
): Promise<PaymentChange> {
  const { data, error } = await client.rpc(
    "unsettle_master_appointment_payment",
    { p_payment_id: paymentId },
  );
  if (error) throw new Error(error.message);
  return parsePaymentChange(data);
}
