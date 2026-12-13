import { describe, expect, it } from "vitest";
import { getCalendarDateRange } from "./calendar";
import { getCalendarNavigationLoad } from "./calendarNavigationLoad";

function plan(
  current: [string, "day" | "week" | "month"],
  next: [string, "day" | "week" | "month"],
  hasFreshData: boolean,
  hasStaleData = false,
) {
  return getCalendarNavigationLoad({
    currentRange: getCalendarDateRange(current[0], current[1]),
    currentView: current[1],
    hasFreshData,
    hasStaleData,
    nextRange: getCalendarDateRange(next[0], next[1]),
    nextView: next[1],
  });
}

describe("getCalendarNavigationLoad", () => {
  it("refreshes in place when returning to the same stale day", () => {
    // Today tab -> other tabs for over a minute -> Today again.
    expect(plan(["2026-12-13", "day"], ["2026-12-13", "day"], false)).toBe(
      "refresh",
    );
  });

  it("refreshes in place for another date inside the same stale week", () => {
    expect(plan(["2026-12-14", "week"], ["2026-12-16", "week"], false)).toBe(
      "refresh",
    );
  });

  it("loads a different stale range", () => {
    expect(plan(["2026-12-12", "day"], ["2026-12-13", "day"], false)).toBe(
      "load",
    );
    expect(plan(["2026-12-13", "month"], ["2026-12-13", "day"], false)).toBe(
      "load",
    );
  });

  it("does nothing when the data is fresh or the month view is next", () => {
    expect(plan(["2026-12-12", "day"], ["2026-12-13", "day"], true)).toBe(
      "none",
    );
    expect(plan(["2026-12-13", "day"], ["2026-12-13", "month"], false)).toBe(
      "none",
    );
  });

  it("renders a stale cached range in the background instead of loading", () => {
    expect(
      plan(["2026-12-13", "day"], ["2026-12-14", "day"], false, true),
    ).toBe("background");
  });

  it("loads a range with no cache at all", () => {
    expect(
      plan(["2026-12-13", "day"], ["2026-12-14", "day"], false, false),
    ).toBe("load");
  });
});
