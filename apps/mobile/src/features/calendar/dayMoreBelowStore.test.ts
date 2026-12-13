import { describe, expect, it, vi } from "vitest";

import { createDayMoreBelowStore } from "./dayMoreBelowStore";

describe("createDayMoreBelowStore", () => {
  it("notifies subscribers only when the value changes", () => {
    const store = createDayMoreBelowStore();
    const listener = vi.fn();
    store.subscribe(listener);

    store.set({ count: 2, nextTop: 400 });
    store.set({ count: 2, nextTop: 400 });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.get()).toEqual({ count: 2, nextTop: 400 });

    store.set(null);
    expect(listener).toHaveBeenCalledTimes(2);
    expect(store.get()).toBeNull();
    store.set(null);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("stops notifying after unsubscribe", () => {
    const store = createDayMoreBelowStore();
    const listener = vi.fn();
    store.subscribe(listener)();
    store.set({ count: 1, nextTop: 10 });
    expect(listener).not.toHaveBeenCalled();
  });
});
