import type {
  AppointmentStatus,
  MasterAppointment,
} from "../appointments/manualBooking";
import { formatDateInTimeZone } from "../availability/personalBlocks";

/**
 * Terminal cancelled states. A declined request is stored as
 * `cancelled_by_master`; the status enum has no separate rejected or expired
 * value. Completed and no-show visits are not cancellations.
 */
export function isCancelledAppointmentStatus(
  status: AppointmentStatus,
): boolean {
  return status === "cancelled_by_master" || status === "cancelled_by_customer";
}

/** Appointments the calendar grids, counts and free-time maths may use. */
export function getVisibleCalendarAppointments(
  appointments: readonly MasterAppointment[],
): MasterAppointment[] {
  return appointments.filter(
    (appointment) => !isCancelledAppointmentStatus(appointment.status),
  );
}

/** Cancelled records starting on a local date, earliest first. */
export function getCancelledAppointmentsForDate(
  appointments: readonly MasterAppointment[],
  date: string,
  timezone: string,
): MasterAppointment[] {
  return appointments
    .filter(
      (appointment) =>
        isCancelledAppointmentStatus(appointment.status) &&
        formatDateInTimeZone(new Date(appointment.starts_at), timezone) ===
          date,
    )
    .sort(
      (left, right) =>
        new Date(left.starts_at).getTime() -
        new Date(right.starts_at).getTime(),
    );
}
