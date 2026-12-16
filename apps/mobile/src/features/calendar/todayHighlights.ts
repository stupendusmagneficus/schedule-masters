import type { Database } from "@schedule-app/api";

type AppointmentStatus = Database["public"]["Enums"]["appointment_status"];

export type TodayHighlights = {
  /** Visits happening right now: started, not yet over, not closed. */
  readonly currentIds: ReadonlySet<string>;
  /** The first open visit that has not started yet. */
  readonly nextId: string | null;
};

const EMPTY: TodayHighlights = { currentIds: new Set(), nextId: null };

/**
 * Which rows on the Today list carry "In progress" and "Next booking".
 *
 * Only open visits (pending or confirmed) count: a visit the master closed,
 * marked no-show or cancelled never gets a label. A visit that has started
 * is no longer "next"; it is "in progress" until its slot ends, then it
 * gets no label at all. Derived from the clock, so the caller re-runs it
 * as time passes.
 */
export function getTodayHighlights(
  appointments: readonly {
    readonly ends_at: string;
    readonly id: string;
    readonly starts_at: string;
    readonly status: AppointmentStatus;
  }[],
  now: Date,
): TodayHighlights {
  const nowMs = now.getTime();
  const currentIds = new Set<string>();
  let next: { id: string; startMs: number } | null = null;

  for (const appointment of appointments) {
    if (appointment.status !== "pending" && appointment.status !== "confirmed")
      continue;
    const startMs = new Date(appointment.starts_at).getTime();
    const endMs = new Date(appointment.ends_at).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs)) continue;

    if (startMs > nowMs) {
      if (!next || startMs < next.startMs) {
        next = { id: appointment.id, startMs };
      }
    } else if (endMs > nowMs && appointment.status === "confirmed") {
      currentIds.add(appointment.id);
    }
  }

  if (!next && currentIds.size === 0) return EMPTY;
  return { currentIds, nextId: next?.id ?? null };
}
