import { describe, expect, it, vi } from "vitest";

import { createPageScrollEvents } from "./pageScrollEvents";

describe("createPageScrollEvents", () => {
  it("merges metrics and notifies listeners until they unsubscribe", () => {
    const events = createPageScrollEvents();
    const listener = vi.fn();
    const unsubscribe = events.subscribe(listener);
    events.emit({ viewportHeight: 700 });
    events.emit({ offsetY: 120 });
    expect(listener).toHaveBeenLastCalledWith({
      offsetY: 120,
      viewportHeight: 700,
    });
    unsubscribe();
    events.emit({ offsetY: 300 });
    expect(listener).toHaveBeenCalledTimes(2);
    expect(events.current()).toEqual({ offsetY: 300, viewportHeight: 700 });
  });
});
