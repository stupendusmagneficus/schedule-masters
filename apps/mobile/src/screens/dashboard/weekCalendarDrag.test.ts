import { describe, expect, it } from "vitest";

import { getWeekDragTarget } from "./weekCalendarDrag";
import { WEEK_CALENDAR_VISIBLE_SLOT_HEIGHT } from "./weekCalendarTouchTarget";

const base = {
  columnWidth: 48,
  dayCount: 7,
  dx: 0,
  dy: 0,
  durationMinutes: 60,
  fromDayIndex: 2,
  gridEndMinute: 18 * 60,
  gridStartMinute: 9 * 60,
  startMinute: 12 * 60,
};

describe("getWeekDragTarget", () => {
  it("stays in place without movement", () => {
    expect(getWeekDragTarget(base)).toEqual({ dayIndex: 2, minute: 720 });
  });

  it("moves to the neighbouring day after half a column", () => {
    expect(getWeekDragTarget({ ...base, dx: 25 }).dayIndex).toBe(3);
    expect(getWeekDragTarget({ ...base, dx: -70 }).dayIndex).toBe(1);
  });

  it("keeps the booking inside the week", () => {
    expect(getWeekDragTarget({ ...base, dx: 1000 }).dayIndex).toBe(6);
    expect(getWeekDragTarget({ ...base, dx: -1000 }).dayIndex).toBe(0);
  });

  it("snaps the time to quarter hours", () => {
    const halfHour = WEEK_CALENDAR_VISIBLE_SLOT_HEIGHT;
    expect(getWeekDragTarget({ ...base, dy: halfHour }).minute).toBe(750);
    expect(getWeekDragTarget({ ...base, dy: halfHour * 0.55 }).minute).toBe(
      735,
    );
    expect(getWeekDragTarget({ ...base, dy: -halfHour * 2 }).minute).toBe(660);
  });

  it("keeps the whole booking inside working hours", () => {
    expect(getWeekDragTarget({ ...base, dy: -10_000 }).minute).toBe(540);
    expect(getWeekDragTarget({ ...base, dy: 10_000 }).minute).toBe(1020);
  });
});
