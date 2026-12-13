import type { DayTimelineBelow } from "./dayTimelineBelow";

export type DayMoreBelowStore = {
  readonly get: () => DayTimelineBelow | null;
  readonly set: (below: DayTimelineBelow | null) => void;
  readonly subscribe: (listener: () => void) => () => void;
};

/**
 * Holds the day view's "more bookings below" state outside React, so a change
 * re-renders only the chip and not the whole dashboard.
 */
export function createDayMoreBelowStore(): DayMoreBelowStore {
  let value: DayTimelineBelow | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next) => {
      if (next?.count === value?.count && next?.nextTop === value?.nextTop) {
        return;
      }
      value = next;
      for (const listener of listeners) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
