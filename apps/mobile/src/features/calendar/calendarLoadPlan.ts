export type CachedRangeState = {
  readonly isStale: boolean;
} | null;

export type CalendarLoadPlan = {
  /** Render the cached data immediately. */
  readonly showCached: boolean;
  /** Fetch from the network (in the background when data is shown). */
  readonly fetch: boolean;
  /** Blocking spinner: only when there is nothing to render for the range. */
  readonly blockingSpinner: boolean;
  /** Quiet refresh indicator: data is on screen while a fetch runs. */
  readonly refreshing: boolean;
};

/**
 * Stale-while-revalidate decision for one calendar range.
 *
 * - fresh cache: render it, no request.
 * - stale cache (or an explicit reload): render what we have and refetch
 *   quietly. Data is never cleared and the blocking spinner never shows.
 * - nothing cached: show the spinner, unless an explicit reload is replacing
 *   data that is already on screen for this range.
 */
export function getCalendarLoadPlan({
  cached,
  hasDisplayedData,
  refresh,
}: {
  readonly cached: CachedRangeState;
  readonly hasDisplayedData: boolean;
  readonly refresh: boolean;
}): CalendarLoadPlan {
  if (cached) {
    const fetch = cached.isStale || refresh;
    return {
      blockingSpinner: false,
      fetch,
      refreshing: fetch,
      showCached: true,
    };
  }
  const quiet = refresh && hasDisplayedData;
  return {
    blockingSpinner: !quiet,
    fetch: true,
    refreshing: quiet,
    showCached: false,
  };
}

export function shouldShowBlockingSpinner(
  plan: Pick<CalendarLoadPlan, "blockingSpinner">,
): boolean {
  return plan.blockingSpinner;
}
