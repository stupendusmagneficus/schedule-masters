import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  isRescheduleConflictMessage,
  RescheduleConflictError,
} from "./rescheduleAppointment";

export type VisitDurationChange = {
  readonly durationMinutes: number;
  readonly endsAt: string;
};

export function getVisitDuration(durations: readonly number[]): number {
  return durations.reduce((total, minutes) => total + minutes, 0);
}

export function replaceDurationAt(
  durations: readonly number[],
  index: number,
  minutes: number,
): number[] {
  return durations.map((current, position) =>
    position === index ? minutes : current,
  );
}

/** A line may take 0 minutes only while another one gives the visit time. */
export function canLineTakeNoTime(
  durations: readonly number[],
  index: number,
): boolean {
  return getVisitDuration(replaceDurationAt(durations, index, 0)) > 0;
}

/**
 * Changes how long the services of an existing visit take, in line order.
 * Throws RescheduleConflictError when the longer visit needs the master's
 * confirmation to overlap.
 */
export async function setAppointmentDurations(
  client: SupabaseClient<Database>,
  workspaceId: string,
  appointmentId: string,
  durations: readonly number[],
  options: { readonly allowOverlap?: boolean } = {},
): Promise<VisitDurationChange> {
  const { data, error } = await client.rpc("set_master_appointment_durations", {
    p_appointment_id: appointmentId,
    p_duration_minutes: [...durations],
    p_workspace_id: workspaceId,
    ...(options.allowOverlap ? { p_allow_overlap: true } : {}),
  });
  if (error) {
    if (isRescheduleConflictMessage(error.message)) {
      throw new RescheduleConflictError();
    }
    throw new Error(error.message);
  }
  const response = data as {
    durationMinutes?: unknown;
    endsAt?: unknown;
  } | null;
  if (
    typeof response?.durationMinutes !== "number" ||
    typeof response.endsAt !== "string"
  ) {
    throw new Error("Visit duration response is invalid");
  }
  return {
    durationMinutes: response.durationMinutes,
    endsAt: response.endsAt,
  };
}
