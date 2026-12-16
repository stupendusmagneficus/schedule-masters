import type { Database } from "@schedule-app/api";

type AppointmentStatus = Database["public"]["Enums"]["appointment_status"];
type AppointmentSource = Database["public"]["Enums"]["appointment_source"];

/**
 * Whether a booking's status badge carries information for the master.
 *
 * A booking the master created (or imported) is confirmed by definition, so
 * "Confirmed" on it is noise (owner decision, 16.12.2026). Online bookings
 * keep it: for them confirmation is a real step. Every other status (waiting,
 * completed, no-show, cancelled) is always shown.
 */
export function shouldShowAppointmentStatus(appointment: {
  readonly source?: AppointmentSource | null;
  readonly status: AppointmentStatus;
}): boolean {
  return (
    appointment.status !== "confirmed" ||
    appointment.source === "public_booking"
  );
}
