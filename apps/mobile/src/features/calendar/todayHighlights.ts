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

/**
 * How a row on Today's schedule looks right now:
 * - `done`: closed as completed or no-show, or over without a client;
 * - `unclosed`: confirmed, its slot is over, but the master has not closed it;
 * - `past`: a request (pending) whose time has passed without confirmation;
 * - `current` / `next`: as in {@link getTodayHighlights};
 * - `upcoming`: later today.
 */
export type TodayRowPhase =
  | "current"
  | "done"
  | "next"
  | "past"
  | "unclosed"
  | "upcoming";

export type TodaySchedule = {
  /** Rows already behind the master: done, unclosed or past. */
  readonly behindCount: number;
  /** Minutes until the next visit starts (rounded up), if any. */
  readonly minutesToNext: number | null;
  /** Index of the first row still ahead; the "now" line goes above it. */
  readonly nowLineIndex: number | null;
  readonly phases: ReadonlyMap<string, TodayRowPhase>;
  /** 0–1 share of each current visit's slot that has passed. */
  readonly progress: ReadonlyMap<string, number>;
};

/**
 * Past / now / next for every row of Today's list, so a master sees at a
 * glance where in the day they are (pilot UX review 16.12). Rows must be in
 * start order. Derived from the clock; the caller re-runs it as time passes.
 */
export function getTodaySchedule(
  appointments: readonly {
    /** Null for a booking without a client: nothing to close after it. */
    readonly customer_id?: string | null;
    readonly ends_at: string;
    readonly id: string;
    readonly starts_at: string;
    readonly status: AppointmentStatus;
  }[],
  now: Date,
): TodaySchedule {
  const nowMs = now.getTime();
  const highlights = getTodayHighlights(appointments, now);
  const phases = new Map<string, TodayRowPhase>();
  const progress = new Map<string, number>();
  let behindCount = 0;
  let nowLineIndex: number | null = null;
  let minutesToNext: number | null = null;

  appointments.forEach((appointment, index) => {
    const startMs = new Date(appointment.starts_at).getTime();
    const endMs = new Date(appointment.ends_at).getTime();
    let phase: TodayRowPhase;
    if (appointment.status === "completed" || appointment.status === "no_show")
      phase = "done";
    else if (highlights.currentIds.has(appointment.id)) phase = "current";
    else if (appointment.id === highlights.nextId) phase = "next";
    else if (startMs > nowMs) phase = "upcoming";
    else if (appointment.status === "confirmed" && endMs <= nowMs)
      phase = appointment.customer_id === null ? "done" : "unclosed";
    else phase = "past";
    phases.set(appointment.id, phase);

    if (phase === "done" || phase === "unclosed" || phase === "past")
      behindCount += 1;
    if (phase === "current" && endMs > startMs) {
      progress.set(
        appointment.id,
        Math.min(Math.max((nowMs - startMs) / (endMs - startMs), 0), 1),
      );
    }
    if (nowLineIndex === null && startMs > nowMs) nowLineIndex = index;
    if (phase === "next") {
      minutesToNext = Math.max(Math.ceil((startMs - nowMs) / 60_000), 1);
    }
  });

  return {
    behindCount,
    minutesToNext,
    // A line above the first row says nothing the order doesn't.
    nowLineIndex: nowLineIndex === 0 ? null : nowLineIndex,
    phases,
    progress,
  };
}
