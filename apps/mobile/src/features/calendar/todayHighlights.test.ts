import { describe, expect, it } from "vitest";

import { getTodayHighlights } from "./todayHighlights";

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
