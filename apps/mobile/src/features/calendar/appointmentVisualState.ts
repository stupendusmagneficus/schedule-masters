import type { Database } from "@schedule-app/api";

type AppointmentStatus = Database["public"]["Enums"]["appointment_status"];
type AppointmentSource = Database["public"]["Enums"]["appointment_source"];

/**
 * How a booking looks in the calendar grid. Derived from the stored status
 * and the clock; nothing here is saved.
 *
 * - upcoming / online: confirmed and still ahead (source keeps its colour)
 * - pending: an online request that waits for the master's decision
 * - inProgress: the visit is happening now
 * - unclosed: the visit is over but nobody marked it done or no-show
 * - completed / noShow: the visit is closed
 * - cancelled: hidden from the grid, kept for completeness
 */
export type AppointmentVisualState =
  | "cancelled"
  | "completed"
  | "inProgress"
  | "noShow"
  | "online"
  | "pending"
  | "unclosed"
  | "upcoming";

export function getAppointmentVisualState(
  appointment: {
    /** Null for a booking without a client: there is no visit to close. */
    readonly customerId?: string | null;
    readonly endAt: string;
    readonly source?: AppointmentSource | null;
    readonly startAt: string;
    readonly status: AppointmentStatus;
  },
  now: Date = new Date(),
): AppointmentVisualState {
  switch (appointment.status) {
    case "cancelled_by_customer":
    case "cancelled_by_master":
      return "cancelled";
    case "completed":
      return "completed";
    case "no_show":
      return "noShow";
  }

  const nowMs = now.getTime();
  const startMs = new Date(appointment.startAt).getTime();
  const endMs = new Date(appointment.endAt).getTime();

  if (endMs <= nowMs) {
    return appointment.customerId === null ? "completed" : "unclosed";
  }
  if (appointment.status === "pending") return "pending";
  if (startMs <= nowMs) return "inProgress";
  return appointment.source === "public_booking" ? "online" : "upcoming";
}

/**
 * The visit is settled: its card gets a grey top bar so that it does not
 * read as open. An unclosed visit still needs the master and is not closed.
 */
export function isClosedVisualState(state: AppointmentVisualState): boolean {
  return state === "completed" || state === "noShow" || state === "cancelled";
}
