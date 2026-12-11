import {
  type DayTimeline,
  timelineSlotHeight,
  timelineSlotMinutes,
} from "./dayTimeline";

export type DayTimelineBelow = {
  /** Bookings that start below the visible part of the day. */
  readonly count: number;
  /** Offset of the first hidden booking from the top of the timeline. */
  readonly nextTop: number;
};

/** Pixel offset of a minute from the top of the day timeline. */
export function getDayTimelineTop(
  timeline: Pick<DayTimeline, "startMinute">,
  minute: number,
) {
  return (
    ((minute - timeline.startMinute) / timelineSlotMinutes) * timelineSlotHeight
  );
}

/**
 * Bookings whose start is below `visibleBottom` (pixels from the top of the
 * timeline). Personal blocks and breaks are not counted.
 */
export function getDayTimelineBelow(
  timeline: Pick<DayTimeline, "events" | "startMinute">,
  visibleBottom: number,
): DayTimelineBelow | null {
  let count = 0;
  let nextTop = Number.POSITIVE_INFINITY;
  for (const event of timeline.events) {
    if (event.kind !== "appointment") continue;
    const top = getDayTimelineTop(timeline, event.startMinute);
    if (top < visibleBottom) continue;
    count += 1;
    nextTop = Math.min(nextTop, top);
  }
  return count === 0 ? null : { count, nextTop };
}
