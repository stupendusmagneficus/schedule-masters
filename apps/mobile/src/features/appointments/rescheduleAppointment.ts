import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { AppointmentStatus } from "./manualBooking";
import {
  loadSlotOptionsWithFallback,
  type MasterSlotOption,
} from "./slotOptions";

type RescheduleClient = SupabaseClient<Database>;

type ReschedulableAppointment = {
  readonly status: AppointmentStatus;
};

/** Every visit can move, a finished one too; a cancelled one cannot. */
export function canRescheduleAppointment(
  appointment: ReschedulableAppointment,
): boolean {
  return (
    appointment.status !== "cancelled_by_master" &&
    appointment.status !== "cancelled_by_customer"
  );
}

type PaidAppointment = {
  readonly paid_amount?: number | null;
  readonly status: AppointmentStatus;
};

/** Whether cancelling, deleting or moving the visit ahead drops its money. */
export function hasReceivedPayment(appointment: PaidAppointment): boolean {
  return (
    appointment.status === "completed" &&
    Number(appointment.paid_amount ?? 0) > 0
  );
}

/**
 * A finished visit moved ahead of now becomes upcoming again, so its payment
 * is cancelled. The master confirms that first.
 */
export function moveCancelsPayment(
  appointment: PaidAppointment,
  startsAt: string,
  now: Date = new Date(),
): boolean {
  return (
    hasReceivedPayment(appointment) &&
    new Date(startsAt).getTime() > now.getTime()
  );
}

export async function listRescheduleSlots(
  client: RescheduleClient,
  workspaceId: string,
  appointmentId: string,
  date: string,
  /** Length the visit is about to get; its booked length when absent. */
  durationMinutes?: number,
): Promise<MasterSlotOption[]> {
  const params = {
    p_appointment_id: appointmentId,
    p_date: date,
    p_workspace_id: workspaceId,
  };
  return loadSlotOptionsWithFallback(
    () =>
      client.rpc("get_master_reschedule_slot_options", {
        ...params,
        ...(durationMinutes ? { p_duration_minutes: durationMinutes } : {}),
      }),
    () => client.rpc("get_master_reschedule_slots", params),
  );
}

/** The chosen time is taken or outside the schedule; the master may force it. */
export class RescheduleConflictError extends Error {
  constructor() {
    super("Selected time is no longer available");
    this.name = "RescheduleConflictError";
  }
}

export function isRescheduleConflictMessage(message: string): boolean {
  return message.includes("Selected time is no longer available");
}

export async function rescheduleMasterAppointment(
  client: RescheduleClient,
  workspaceId: string,
  appointmentId: string,
  startsAt: string,
  options: {
    readonly allowOverlap?: boolean;
    readonly cancelPayment?: boolean;
    /** New minutes per service, in line order; absent keeps them. */
    readonly durations?: readonly number[];
  } = {},
): Promise<void> {
  const { error } = await client.rpc("reschedule_master_appointment", {
    p_appointment_id: appointmentId,
    p_starts_at: startsAt,
    p_workspace_id: workspaceId,
    ...(options.allowOverlap ? { p_allow_overlap: true } : {}),
    ...(options.cancelPayment ? { p_cancel_payment: true } : {}),
    ...(options.durations
      ? { p_duration_minutes: [...options.durations] }
      : {}),
  });
  if (!error) return;
  if (isRescheduleConflictMessage(error.message)) {
    throw new RescheduleConflictError();
  }
  throw new Error(error.message);
}
