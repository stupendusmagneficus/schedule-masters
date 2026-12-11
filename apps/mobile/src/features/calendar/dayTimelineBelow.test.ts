import { describe, expect, it } from "vitest";

import { getDayTimelineBelow, getDayTimelineTop } from "./dayTimelineBelow";

const event = (
  id: string,
  startMinute: number,
  kind: "appointment" | "block" = "appointment",
) => ({
  endMinute: startMinute + 60,
  id,
  kind,
  startMinute,
  subtitle: "",
  title: id,
});

const timeline = {
  events: [
    event("morning", 9 * 60),
    event("pause", 13 * 60, "block"),
    event("evening", 18 * 60),
    event("late", 19 * 60 + 30),
  ],
  startMinute: 8 * 60,
};

describe("getDayTimelineTop", () => {
  it("places a minute by 30-minute rows from the timeline start", () => {
    expect(getDayTimelineTop(timeline, 9 * 60)).toBe(96);
  });
});

describe("getDayTimelineBelow", () => {
  it("counts bookings below the visible part and finds the nearest", () => {
    const visibleBottom = getDayTimelineTop(timeline, 14 * 60);
    expect(getDayTimelineBelow(timeline, visibleBottom)).toEqual({
      count: 2,
      nextTop: getDayTimelineTop(timeline, 18 * 60),
    });
  });

  it("ignores pauses and returns nothing when all bookings are visible", () => {
    const visibleBottom = getDayTimelineTop(timeline, 20 * 60);
    expect(getDayTimelineBelow(timeline, visibleBottom)).toBeNull();
    expect(
      getDayTimelineBelow(
        { events: [event("pause", 15 * 60, "block")], startMinute: 480 },
        0,
      ),
    ).toBeNull();
  });
});
