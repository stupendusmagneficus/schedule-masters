import { describe, expect, it } from "vitest";

import {
  getFollowingBookableDate,
  getHourInTimeZone,
  getNextBookableDate,
  getTimeZoneName,
  getTodayInTimeZone,
  getUpcomingDates,
  isDifferentTimeZone,
  parseDateInput,
} from "./dates";

describe("booking dates", () => {
  it("skips weekends when selecting the next bookable date", () => {
    expect(getNextBookableDate(new Date("2026-09-04T12:00:00Z"))).toBe(
      "2026-09-07",
    );
  });

  it("skips weekends when moving to another date", () => {
    expect(getFollowingBookableDate("2026-09-05")).toBe("2026-09-07");
  });

  it("parses an input date without shifting the local calendar day", () => {
    const parsed = parseDateInput("2030-01-07");

    expect(parsed.getFullYear()).toBe(2030);
    expect(parsed.getMonth()).toBe(0);
    expect(parsed.getDate()).toBe(7);
  });

  it("lists upcoming days across a month boundary", () => {
    expect(getUpcomingDates(3, new Date(2030, 0, 30, 9))).toEqual([
      "2030-01-30",
      "2030-01-31",
      "2030-02-01",
    ]);
  });
});

describe("salon time zone", () => {
  // 23:30 UTC on 13 Dec is already 14 Dec in Prague and still 13 Dec in New York.
  const lateEvening = new Date("2026-12-13T23:30:00Z");

  it("finds today's date in the salon's zone", () => {
    expect(getTodayInTimeZone("Europe/Prague", lateEvening)).toBe("2026-12-14");
    expect(getTodayInTimeZone("America/New_York", lateEvening)).toBe(
      "2026-12-13",
    );
  });

  it("starts upcoming dates at the salon's today", () => {
    expect(getUpcomingDates(2, lateEvening, "Europe/Prague")).toEqual([
      "2026-12-14",
      "2026-12-15",
    ]);
  });

  it("reads the hour of a slot in the salon's zone", () => {
    expect(
      getHourInTimeZone(new Date("2026-12-14T08:00:00Z"), "Europe/Prague"),
    ).toBe(9);
    expect(
      getHourInTimeZone(new Date("2026-07-14T08:00:00Z"), "Europe/Prague"),
    ).toBe(10);
  });

  it("falls back to the device for an unknown zone", () => {
    expect(getTodayInTimeZone("Mars/Base", new Date(2030, 0, 3, 12))).toBe(
      "2030-01-03",
    );
    expect(isDifferentTimeZone("Mars/Base")).toBe(false);
  });

  it("detects when the device shows another wall-clock time", () => {
    const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(isDifferentTimeZone(deviceZone)).toBe(false);
    // UTC+14 and UTC−11 cannot both match the device.
    expect(
      isDifferentTimeZone("Pacific/Kiritimati") ||
        isDifferentTimeZone("Pacific/Pago_Pago"),
    ).toBe(true);
  });
});

describe("getTimeZoneName", () => {
  it("names the zone in the page language", () => {
    expect(getTimeZoneName("Europe/Prague", "en")).toMatch(/Central European/);
  });

  it("falls back to the zone id", () => {
    expect(getTimeZoneName("Mars/Olympus_Mons", "en")).toBe(
      "Mars/Olympus Mons",
    );
  });
});
