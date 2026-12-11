import { describe, expect, it } from "vitest";

import { getDayTimelineFocusMinute } from "./dayTimelineFocus";

const booking = (startMinute: number, endMinute: number) => ({
  endMinute,
  kind: "appointment" as const,
  startMinute,
});

describe("getDayTimelineFocusMinute", () => {
  it("focuses today's next booking even when it is hours away", () => {
    expect(
      getDayTimelineFocusMinute(
        [booking(9 * 60, 10 * 60), booking(17 * 60, 18 * 60)],
        10 * 60,
      ),
    ).toBe(17 * 60);
  });

  it("keeps an ongoing booking in view", () => {
    expect(getDayTimelineFocusMinute([booking(600, 660)], 630)).toBe(600);
  });

  it("falls back to the current time when nothing is left today", () => {
    expect(getDayTimelineFocusMinute([booking(540, 600)], 700)).toBe(700);
  });

  it("ignores pauses and focuses the first booking on other days", () => {
    expect(
      getDayTimelineFocusMinute(
        [
          { endMinute: 780, kind: "block", startMinute: 720 },
          booking(900, 960),
          booking(840, 870),
        ],
        null,
      ),
    ).toBe(840);
  });

  it("stays at the top of an empty day", () => {
    expect(getDayTimelineFocusMinute([], null)).toBeNull();
  });
});
