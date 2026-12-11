import type { DayTimelineEvent } from "./dayTimeline";

type FocusEvent = Pick<DayTimelineEvent, "endMinute" | "kind" | "startMinute">;

/**
 * Minute the day view should scroll to when it opens, or null to stay at the
 * top. Today it is the next (or ongoing) booking, else the current time; on
 * other days it is the first booking.
 */
export function getDayTimelineFocusMinute(
  events: readonly FocusEvent[],
  nowMinute: number | null,
): number | null {
  const bookings = events
    .filter((event) => event.kind === "appointment")
    .sort((left, right) => left.startMinute - right.startMinute);
  if (nowMinute === null) return bookings[0]?.startMinute ?? null;
  return (
    bookings.find((event) => event.endMinute > nowMinute)?.startMinute ??
    nowMinute
  );
}
