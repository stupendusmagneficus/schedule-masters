import type { CalendarDateRange, CalendarView } from "./calendar";

/**
 * What the calendar has to do when the master moves to another date or view.
 *
 * - `none`: the data is already on screen (fresh cache, or the month view,
 *   which loads through its own window).
 * - `load`: a new range is needed; show the loading state until it arrives.
 * - `refresh`: the range is the same but its cache went stale. The range
 *   effect does not run again for an unchanged range, so the caller must
 *   refresh in place. Showing a loading state here without starting a load is
 *   what left the Today screen spinning forever.
 * - `background`: another range whose cache is stale. Render it right away;
 *   the range effect revalidates it without a blocking spinner.
 */
export type CalendarNavigationLoad = "none" | "load" | "refresh" | "background";

export function getCalendarNavigationLoad({
  currentRange,
  currentView,
  hasFreshData,
  hasStaleData = false,
  nextRange,
  nextView,
}: {
  readonly currentRange: CalendarDateRange;
  readonly currentView: CalendarView;
  readonly hasFreshData: boolean;
  readonly hasStaleData?: boolean;
  readonly nextRange: CalendarDateRange;
  readonly nextView: CalendarView;
}): CalendarNavigationLoad {
  if (nextView === "month" || hasFreshData) return "none";
  const sameRange =
    currentView === nextView &&
    currentRange.fromDate === nextRange.fromDate &&
    currentRange.toDate === nextRange.toDate;
  if (sameRange) return "refresh";
  return hasStaleData ? "background" : "load";
}
