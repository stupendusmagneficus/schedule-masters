import { describe, expect, it } from "vitest";
import {
  findFirstAvailableDay,
  findNextAvailableDay,
  parseAvailableDays,
} from "./availableDays";

const rows = [
  { day: "2030-01-06", slot_count: 0, first_starts_at: null },
  {
    day: "2030-01-07",
    slot_count: 3,
    first_starts_at: "2030-01-07T08:00:00+00:00",
  },
  { day: "2030-01-08", slot_count: 0, first_starts_at: null },
  {
    day: "2030-01-09",
    slot_count: 1,
    first_starts_at: "2030-01-09T13:00:00+00:00",
  },
];

describe("available days", () => {
  it("parses RPC rows and skips invalid ones", () => {
    expect(parseAvailableDays([...rows, { day: 1 }, null])).toEqual([
      { date: "2030-01-06", slotCount: 0, firstStartsAt: null },
      {
        date: "2030-01-07",
        slotCount: 3,
        firstStartsAt: "2030-01-07T08:00:00+00:00",
      },
      { date: "2030-01-08", slotCount: 0, firstStartsAt: null },
      {
        date: "2030-01-09",
        slotCount: 1,
        firstStartsAt: "2030-01-09T13:00:00+00:00",
      },
    ]);
    expect(parseAvailableDays(null)).toEqual([]);
  });

  it("finds the first and the next day with free time", () => {
    const days = parseAvailableDays(rows);
    expect(findFirstAvailableDay(days)?.date).toBe("2030-01-07");
    expect(findFirstAvailableDay(days, "2030-01-08")?.date).toBe("2030-01-09");
    expect(findNextAvailableDay(days, "2030-01-07")?.date).toBe("2030-01-09");
    expect(findNextAvailableDay(days, "2030-01-09")).toBeNull();
  });
});
