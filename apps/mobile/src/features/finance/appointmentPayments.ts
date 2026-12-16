import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";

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

export type PaymentChange = {
  readonly payment: AppointmentPayment;
  readonly paidAmount: number;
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
    voidsPaymentId,
    eet: parseEet(value.eet),
  };
}

export function parsePaymentChange(value: unknown): PaymentChange {
  if (!isRecord(value)) throw new Error("Payment response is invalid");
  const { payment, paidAmount } = value;
  if (typeof paidAmount !== "number" || !Number.isFinite(paidAmount)) {
    throw new Error("Payment response is invalid");
  }
  return { payment: parsePayment(payment), paidAmount };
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

/** What is still due, never negative; a tip above the price leaves zero. */
export function remainingAmount(price: number, paid: number): number {
  return Math.max(0, Math.round((price - paid) * 100) / 100);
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

export async function recordMasterAppointmentPayment(
  client: PaymentsClient,
  appointmentId: string,
  amount: number,
  method: SelectablePaymentMethod,
): Promise<PaymentChange> {
  const { data, error } = await client.rpc(
    "record_master_appointment_payment",
    { p_amount: amount, p_appointment_id: appointmentId, p_method: method },
  );
  if (error) throw new Error(error.message);
  return parsePaymentChange(data);
}

export async function voidMasterAppointmentPayment(
  client: PaymentsClient,
  paymentId: string,
): Promise<PaymentChange> {
  const { data, error } = await client.rpc("void_master_appointment_payment", {
    p_payment_id: paymentId,
  });
  if (error) throw new Error(error.message);
  return parsePaymentChange(data);
}
