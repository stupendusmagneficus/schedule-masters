import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  formatDateInTimeZone,
  formatTimeInTimeZone,
} from "../availability/personalBlocks";
import {
  getDayTimelineSlotStart,
  timeToMinutes,
} from "../calendar/dayTimeline";
import type { MasterAppointment } from "./manualBooking";
import {
  isRescheduleConflictMessage,
  RescheduleConflictError,
  rescheduleMasterAppointment,
} from "./rescheduleAppointment";

type CustomerlessClient = SupabaseClient<Database>;

/** A booking the master names instead of picking a client, e.g. "Boxing". */
export type CustomerlessDraft = {
  readonly date: string;
  /** Whole minutes as typed text. */
  readonly duration: string;
  readonly locationId: string | null;
  readonly note: string;
  /** Local "HH:MM". */
  readonly startTime: string;
  readonly title: string;
};

export type CustomerlessValidationError =
  | "date"
  | "duration"
  | "endsNextDay"
  | "time"
  | "title";

export const CUSTOMERLESS_TITLE_MAX_LENGTH = 120;
const MIN_DURATION_MINUTES = 5;
const DEFAULT_DURATION_MINUTES = 60;
const MINUTES_PER_DAY = 24 * 60;

export function isCustomerlessAppointment(appointment: {
  readonly customer_id?: string | null;
}): boolean {
  return appointment.customer_id === null;
}

export function createCustomerlessDraft(
  date: string,
  startsAt: string | undefined,
  timezone: string,
  now: Date = new Date(),
): CustomerlessDraft {
  return {
    date: startsAt ? formatDateInTimeZone(new Date(startsAt), timezone) : date,
    duration: String(DEFAULT_DURATION_MINUTES),
    locationId: null,
    note: "",
    startTime: startsAt
      ? formatTimeInTimeZone(new Date(startsAt), timezone)
      : getDefaultStartTime(date, timezone, now),
    title: "",
  };
}

export function getCustomerlessDraft(
  appointment: MasterAppointment,
  timezone: string,
): CustomerlessDraft {
  const startsAt = new Date(appointment.starts_at);
  return {
    date: formatDateInTimeZone(startsAt, timezone),
    duration: String(appointment.duration_minutes),
    locationId: appointment.location_id ?? null,
    note: appointment.master_note ?? "",
    startTime: formatTimeInTimeZone(startsAt, timezone),
    title: appointment.customer_name,
  };
}

export function validateCustomerlessDraft(
  draft: CustomerlessDraft,
): CustomerlessValidationError | null {
  if (!draft.title.trim()) return "title";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) return "date";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.startTime)) return "time";
  const duration = Number(draft.duration);
  if (!Number.isInteger(duration) || duration < MIN_DURATION_MINUTES) {
    return "duration";
  }
  // The day grid shows a booking inside one local day.
  if (timeToMinutes(draft.startTime) + duration >= MINUTES_PER_DAY) {
    return "endsNextDay";
  }
  return null;
}

export async function createCustomerlessAppointment(
  client: CustomerlessClient,
  workspaceId: string,
  timezone: string,
  draft: CustomerlessDraft,
  idempotencyKey: string,
  options: { readonly allowOverlap?: boolean } = {},
): Promise<string> {
  const { data, error } = await client.rpc(
    "create_master_customerless_appointment",
    {
      ...toParams(draft, timezone, options.allowOverlap),
      p_idempotency_key: idempotencyKey,
      p_workspace_id: workspaceId,
    },
  );
  if (error) throw toError(error.message);
  return data;
}

export async function updateCustomerlessAppointment(
  client: CustomerlessClient,
  workspaceId: string,
  timezone: string,
  appointmentId: string,
  draft: CustomerlessDraft,
  options: { readonly allowOverlap?: boolean } = {},
): Promise<void> {
  const { error } = await client.rpc("update_master_customerless_appointment", {
    ...toParams(draft, timezone, options.allowOverlap),
    p_appointment_id: appointmentId,
    p_workspace_id: workspaceId,
  });
  if (error) throw toError(error.message);
}

export async function deleteCustomerlessAppointment(
  client: CustomerlessClient,
  workspaceId: string,
  appointmentId: string,
): Promise<void> {
  const { error } = await client.rpc("delete_master_customerless_appointment", {
    p_appointment_id: appointmentId,
    p_workspace_id: workspaceId,
  });
  if (error) throw new Error(error.message);
}

/**
 * Moves any calendar booking to a new start. A booking without a client has
 * no services to match against free slots, so it is saved as a whole.
 */
export async function moveCalendarAppointment(
  client: CustomerlessClient,
  workspaceId: string,
  appointment: MasterAppointment,
  startsAt: string,
  options: {
    readonly allowOverlap?: boolean;
    readonly cancelPayment?: boolean;
  } = {},
): Promise<void> {
  if (!isCustomerlessAppointment(appointment)) {
    await rescheduleMasterAppointment(
      client,
      workspaceId,
      appointment.id,
      startsAt,
      options,
    );
    return;
  }
  const { error } = await client.rpc("update_master_customerless_appointment", {
    p_appointment_id: appointment.id,
    p_duration_minutes: appointment.duration_minutes,
    p_location_id: appointment.location_id ?? undefined,
    p_master_note: appointment.master_note ?? undefined,
    p_starts_at: startsAt,
    p_title: appointment.customer_name,
    p_workspace_id: workspaceId,
    ...(options.allowOverlap ? { p_allow_overlap: true } : {}),
  });
  if (error) throw toError(error.message);
}

function toParams(
  draft: CustomerlessDraft,
  timezone: string,
  allowOverlap = false,
) {
  return {
    p_duration_minutes: Number(draft.duration),
    p_location_id: draft.locationId ?? undefined,
    p_master_note: draft.note.trim() || undefined,
    p_starts_at: getDayTimelineSlotStart(
      draft.date,
      timeToMinutes(draft.startTime),
      timezone,
    ),
    p_title: draft.title.trim(),
    ...(allowOverlap ? { p_allow_overlap: true } : {}),
  };
}

function toError(message: string): Error {
  return isRescheduleConflictMessage(message)
    ? new RescheduleConflictError()
    : new Error(message);
}

/** The next half hour today, noon on any other day. */
function getDefaultStartTime(
  date: string,
  timezone: string,
  now: Date,
): string {
  if (date !== formatDateInTimeZone(now, timezone)) return "12:00";
  const minutes = timeToMinutes(formatTimeInTimeZone(now, timezone));
  const next = Math.min((Math.floor(minutes / 30) + 1) * 30, 22 * 60 + 30);
  return `${String(Math.floor(next / 60)).padStart(2, "0")}:${String(next % 60).padStart(2, "0")}`;
}
