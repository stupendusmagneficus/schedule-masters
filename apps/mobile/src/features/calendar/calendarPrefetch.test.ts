import { describe, expect, it, vi } from "vitest";
import { getNeighbourRanges, prefetchRanges } from "./calendarPrefetch";

describe("getNeighbourRanges", () => {
  it("returns the previous and next day", () => {
    expect(getNeighbourRanges("2026-12-13", "day")).toEqual([
      { fromDate: "2026-12-12", toDate: "2026-12-12" },
      { fromDate: "2026-12-14", toDate: "2026-12-14" },
    ]);
  });

  it("returns the previous and next week", () => {
    const [previous, next] = getNeighbourRanges("2026-12-16", "week");
    expect(previous).toEqual({ fromDate: "2026-12-07", toDate: "2026-12-13" });
    expect(next).toEqual({ fromDate: "2026-12-21", toDate: "2026-12-27" });
  });

  it("does not prefetch months", () => {
    expect(getNeighbourRanges("2026-12-13", "month")).toEqual([]);
  });
});

describe("prefetchRanges", () => {
  const ranges = getNeighbourRanges("2026-12-13", "day");

  it("loads uncached ranges in order and skips cached ones", async () => {
    const load = vi.fn(async () => undefined);
    await prefetchRanges(ranges, {
      isCached: (range) => range.fromDate === "2026-12-12",
      isCancelled: () => false,
      load,
    });
    expect(load.mock.calls).toEqual([[ranges[1]]]);
  });

  it("stops when cancelled and swallows load errors", async () => {
    let cancelled = false;
    const load = vi.fn(async () => {
      cancelled = true;
      throw new Error("offline");
    });
    await expect(
      prefetchRanges(ranges, {
        isCached: () => false,
        isCancelled: () => cancelled,
        load,
      }),
    ).resolves.toBeUndefined();
    expect(load).toHaveBeenCalledTimes(1);
  });
});
