import { describe, expect, it } from "vitest";
import {
  getCalendarLoadPlan,
  shouldShowBlockingSpinner,
} from "./calendarLoadPlan";

describe("getCalendarLoadPlan", () => {
  it("renders fresh cache without a request or spinner", () => {
    const plan = getCalendarLoadPlan({
      cached: { isStale: false },
      hasDisplayedData: false,
      refresh: false,
    });
    expect(plan).toEqual({
      blockingSpinner: false,
      fetch: false,
      refreshing: false,
      showCached: true,
    });
  });

  it("renders stale cache immediately and refreshes quietly", () => {
    const plan = getCalendarLoadPlan({
      cached: { isStale: true },
      hasDisplayedData: false,
      refresh: false,
    });
    expect(plan.showCached).toBe(true);
    expect(plan.fetch).toBe(true);
    expect(plan.refreshing).toBe(true);
    expect(shouldShowBlockingSpinner(plan)).toBe(false);
  });

  it("refetches explicit reloads without a spinner when data exists", () => {
    const plan = getCalendarLoadPlan({
      cached: { isStale: false },
      hasDisplayedData: true,
      refresh: true,
    });
    expect(plan.fetch).toBe(true);
    expect(shouldShowBlockingSpinner(plan)).toBe(false);
  });

  it("shows the blocking spinner only when nothing is cached", () => {
    const plan = getCalendarLoadPlan({
      cached: null,
      hasDisplayedData: false,
      refresh: false,
    });
    expect(shouldShowBlockingSpinner(plan)).toBe(true);
    expect(plan.showCached).toBe(false);
  });

  it("keeps the displayed range while an uncached explicit reload runs", () => {
    const plan = getCalendarLoadPlan({
      cached: null,
      hasDisplayedData: true,
      refresh: true,
    });
    expect(shouldShowBlockingSpinner(plan)).toBe(false);
    expect(plan.refreshing).toBe(true);
  });

  it("spins for an uncached explicit reload with nothing displayed", () => {
    const plan = getCalendarLoadPlan({
      cached: null,
      hasDisplayedData: false,
      refresh: true,
    });
    expect(shouldShowBlockingSpinner(plan)).toBe(true);
  });
});
