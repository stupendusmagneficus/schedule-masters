import { describe, expect, it } from "vitest";

import { getTodayHighlights, getTodaySchedule } from "./todayHighlights";

type Status = Parameters<typeof getTodayHighlights>[0][number]["status"];

const booking = (
  id: string,
  starts_at: string,
  ends_at: string,
  status: Status = "confirmed",
) => ({ ends_at, id, starts_at, status });

// 16.12 in Prague (UTC+1): Eva 14:30–16:30, next one 17:00–18:00.
const eva = booking(
  "eva",
  "2026-12-16T13:30:00.000Z",
  "2026-12-16T15:30:00.000Z",
);
const five = booking(
  "five",
  "2026-12-16T16:00:00.000Z",
  "2026-12-16T17:00:00.000Z",
);
const seven = booking(
  "seven",
  "2026-12-16T18:00:00.000Z",
  "2026-12-16T19:00:00.000Z",
);

describe("getTodayHighlights", () => {
  it("skips a visit whose slot is over (the 16:50 pilot report)", () => {
    const result = getTodayHighlights(
      [eva, five, seven],
      new Date("2026-12-16T15:50:00.000Z"),
    );
    expect(result.nextId).toBe("five");
    expect([...result.currentIds]).toEqual([]);
  });

  it("marks a started visit as in progress and points next past it", () => {
    const result = getTodayHighlights(
      [eva, five],
      new Date("2026-12-16T14:00:00.000Z"),
    );
    expect([...result.currentIds]).toEqual(["eva"]);
    expect(result.nextId).toBe("five");
  });

  it("keeps the first visit as next until it starts", () => {
    const result = getTodayHighlights(
      [five, eva],
      new Date("2026-12-16T13:29:00.000Z"),
    );
    expect(result.nextId).toBe("eva");
    expect(result.currentIds.size).toBe(0);
  });

  it("ignores visits the master already closed or cancelled", () => {
    const result = getTodayHighlights(
      [
        { ...eva, status: "completed" },
        { ...five, status: "cancelled_by_customer" },
        { ...seven, status: "no_show" },
      ],
      new Date("2026-12-16T14:00:00.000Z"),
    );
    expect(result.nextId).toBeNull();
    expect(result.currentIds.size).toBe(0);
  });

  it("does not call an unconfirmed request in progress", () => {
    const result = getTodayHighlights(
      [{ ...eva, status: "pending" }],
      new Date("2026-12-16T14:00:00.000Z"),
    );
    expect(result.currentIds.size).toBe(0);
  });

  it("lets a pending request be next", () => {
    const result = getTodayHighlights(
      [{ ...five, status: "pending" }],
      new Date("2026-12-16T14:00:00.000Z"),
    );
    expect(result.nextId).toBe("five");
  });

  it("has no next booking once the day is over", () => {
    const result = getTodayHighlights(
      [eva, five],
      new Date("2026-12-16T20:00:00.000Z"),
    );
    expect(result.nextId).toBeNull();
    expect(result.currentIds.size).toBe(0);
  });
});

describe("getTodaySchedule", () => {
  // 16.12 Prague: 09:30 done, 11:00 confirmed (over), 12:00–13:30 now,
  // 14:00 pending next, 17:00 later. Clock 12:40.
  const day = [
    booking(
      "anna",
      "2026-12-16T08:30:00.000Z",
      "2026-12-16T09:30:00.000Z",
      "completed",
    ),
    booking("eva", "2026-12-16T10:00:00.000Z", "2026-12-16T11:00:00.000Z"),
    booking("maria", "2026-12-16T11:00:00.000Z", "2026-12-16T12:30:00.000Z"),
    booking(
      "sofia",
      "2026-12-16T13:00:00.000Z",
      "2026-12-16T14:00:00.000Z",
      "pending",
    ),
    booking("natalia", "2026-12-16T16:00:00.000Z", "2026-12-16T17:00:00.000Z"),
  ];
  const noon = new Date("2026-12-16T11:40:00.000Z");

  it("does not ask to close a booking without a client", () => {
    const own = day.map((item) => ({ ...item, customer_id: null }));
    const { phases } = getTodaySchedule(own, noon);
    expect(phases.get("eva")).toBe("done");
  });

  it("marks each row past, now or ahead", () => {
    const result = getTodaySchedule(day, noon);
    expect(Object.fromEntries(result.phases)).toEqual({
      anna: "done",
      eva: "unclosed",
      maria: "current",
      natalia: "upcoming",
      sofia: "next",
    });
    expect(result.behindCount).toBe(2);
  });

  it("puts the now line above the first row still ahead", () => {
    expect(getTodaySchedule(day, noon).nowLineIndex).toBe(3);
  });

  it("says how long until the next visit and how far the current one is", () => {
    const result = getTodaySchedule(day, noon);
    expect(result.minutesToNext).toBe(80);
    expect(result.progress.get("maria")).toBeCloseTo(40 / 90);
  });

  it("draws no now line before the first visit of the day", () => {
    const morning = getTodaySchedule(day, new Date("2026-12-16T07:00:00.000Z"));
    expect(morning.nowLineIndex).toBeNull();
    expect(morning.phases.get("eva")).toBe("next");
  });

  it("treats a request whose time passed unconfirmed as past", () => {
    const result = getTodaySchedule(day, new Date("2026-12-16T15:00:00.000Z"));
    expect(result.phases.get("sofia")).toBe("past");
    expect(result.nowLineIndex).toBe(4);
    expect(result.behindCount).toBe(4);
  });

  it("draws the now line at the end once every visit is behind", () => {
    const result = getTodaySchedule(day, new Date("2026-12-16T18:00:00.000Z"));
    expect(result.nowLineIndex).toBeNull();
    expect(result.minutesToNext).toBeNull();
  });
});
