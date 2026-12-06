import { describe, expect, it } from "vitest";
import { summarizeWorkingHours } from "./workingHoursSummary";

const rule = (dayOfWeek: number, start: string, end: string) => ({
  dayOfWeek,
  endLocalTime: end,
  startLocalTime: start,
});

describe("summarizeWorkingHours", () => {
  it("groups consecutive days with the same hours", () => {
    expect(
      summarizeWorkingHours(
        [
          rule(1, "09:00:00", "18:00:00"),
          rule(2, "09:00:00", "18:00:00"),
          rule(3, "09:00:00", "18:00:00"),
          rule(4, "09:00:00", "18:00:00"),
          rule(5, "09:00:00", "18:00:00"),
          rule(6, "10:00:00", "14:00:00"),
        ],
        "en",
      ),
    ).toBe("Mon–Fri 09:00–18:00 · Sat 10:00–14:00");
  });

  it("keeps gaps and split shifts apart", () => {
    expect(
      summarizeWorkingHours(
        [
          rule(3, "13:00", "18:00"),
          rule(1, "09:00", "17:00"),
          rule(3, "09:00", "12:00"),
        ],
        "en",
      ),
    ).toBe("Mon 09:00–17:00 · Wed 09:00–12:00, 13:00–18:00");
  });

  it("returns null without rules", () => {
    expect(summarizeWorkingHours([], "cz")).toBeNull();
  });
});
