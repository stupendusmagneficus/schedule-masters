import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createReloadCoalescer } from "./reloadCoalescer";

describe("createReloadCoalescer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(10_000);
  });
  afterEach(() => vi.useRealTimers());

  it("debounces a burst of events into one reload per resource", () => {
    const run = vi.fn();
    const coalescer = createReloadCoalescer(run);
    coalescer.notify(["calendar", "finance"]);
    vi.advanceTimersByTime(200);
    coalescer.notify(["calendar"]);
    vi.advanceTimersByTime(199);
    expect(run).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(run.mock.calls).toEqual([[["calendar"]], [["finance"]]]);
    vi.advanceTimersByTime(5_000);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("skips a resource whose explicit reload just started", () => {
    const run = vi.fn();
    const coalescer = createReloadCoalescer(run);
    coalescer.markExplicit("calendar");
    vi.advanceTimersByTime(300);
    coalescer.notify(["calendar", "bookingRequests"]);
    vi.advanceTimersByTime(400);
    expect(run.mock.calls).toEqual([[["bookingRequests"]]]);
  });

  it("never skips new online booking requests", () => {
    const run = vi.fn();
    const coalescer = createReloadCoalescer(run);
    coalescer.markExplicit("bookingRequests");
    vi.advanceTimersByTime(300);
    coalescer.notify(["bookingRequests"]);
    vi.advanceTimersByTime(400);
    expect(run.mock.calls).toEqual([[["bookingRequests"]]]);
  });

  it("skips when the explicit reload starts while the event is debounced", () => {
    const run = vi.fn();
    const coalescer = createReloadCoalescer(run);
    coalescer.notify(["calendar"]);
    vi.advanceTimersByTime(100);
    coalescer.markExplicit("calendar");
    vi.advanceTimersByTime(300);
    expect(run).not.toHaveBeenCalled();
  });

  it("still reloads for changes from other devices after the window", () => {
    const run = vi.fn();
    const coalescer = createReloadCoalescer(run);
    coalescer.markExplicit("calendar");
    vi.advanceTimersByTime(2_500);
    coalescer.notify(["calendar"]);
    vi.advanceTimersByTime(400);
    expect(run).toHaveBeenCalledWith(["calendar"]);
  });

  it("does not count its own realtime reloads as explicit ones", () => {
    const reloads: string[] = [];
    const again = createReloadCoalescer((resources) => {
      reloads.push(...resources);
      for (const resource of resources) again.markExplicit(resource);
    });
    again.notify(["calendar"]);
    vi.advanceTimersByTime(400);
    again.notify(["calendar"]);
    vi.advanceTimersByTime(400);
    expect(reloads).toEqual(["calendar", "calendar"]);
  });

  it("cancel drops pending reloads", () => {
    const run = vi.fn();
    const coalescer = createReloadCoalescer(run);
    coalescer.notify(["calendar"]);
    coalescer.cancel();
    vi.advanceTimersByTime(1_000);
    expect(run).not.toHaveBeenCalled();
  });
});
