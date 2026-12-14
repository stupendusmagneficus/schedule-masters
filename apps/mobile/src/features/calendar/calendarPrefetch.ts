import {
  type CalendarDateRange,
  type CalendarView,
  getCalendarDateRange,
  moveCalendarDate,
} from "./calendar";

/** Ranges worth warming after the current one loaded: previous and next. */
export function getNeighbourRanges(
  selectedDate: string,
  view: CalendarView,
): CalendarDateRange[] {
  if (view === "month") return [];
  return ([-1, 1] as const).map((direction) =>
    getCalendarDateRange(moveCalendarDate(selectedDate, view, direction), view),
  );
}

/**
 * Warms the cache for the given ranges one after another. Bounded by the
 * number of ranges, skips ranges that are already fresh, never throws and
 * never touches component state, so cancelling is just a boolean check.
 */
export async function prefetchRanges(
  ranges: readonly CalendarDateRange[],
  {
    isCached,
    isCancelled,
    load,
  }: {
    readonly isCached: (range: CalendarDateRange) => boolean;
    readonly isCancelled: () => boolean;
    readonly load: (range: CalendarDateRange) => Promise<unknown>;
  },
): Promise<void> {
  for (const range of ranges) {
    if (isCancelled()) return;
    if (isCached(range)) continue;
    try {
      await load(range);
    } catch {
      // Prefetching is best effort; the real load reports errors.
    }
  }
}
