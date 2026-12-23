import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { AppointmentStatus } from "./manualBooking";

type DeletableAppointment = {
  readonly source: Database["public"]["Enums"]["appointment_source"];
  readonly starts_at: string;
  readonly status: AppointmentStatus;
};

/**
 * Any visit can be deleted except an online booking that is still ahead: its
 * client expects the visit, so it has to be cancelled first.
 */
export function canDeleteAppointment(
  appointment: DeletableAppointment,
  now: Date = new Date(),
): boolean {
  return !(
    appointment.source === "public_booking" &&
    (appointment.status === "pending" || appointment.status === "confirmed") &&
    new Date(appointment.starts_at).getTime() > now.getTime()
  );
}

export async function deleteMasterAppointment(
  client: SupabaseClient<Database>,
  workspaceId: string,
  appointmentId: string,
): Promise<void> {
  const { error } = await client.rpc("delete_master_appointment", {
    p_appointment_id: appointmentId,
    p_workspace_id: workspaceId,
  });
  if (error) throw new Error(error.message);
}
