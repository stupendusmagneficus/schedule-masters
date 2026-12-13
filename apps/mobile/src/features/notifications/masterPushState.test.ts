import { describe, expect, it } from "vitest";

import {
  clampBadgeCount,
  getNotificationRoute,
  getNotificationsRowState,
  shouldRequestPermission,
} from "./masterPushState";

describe("getNotificationRoute", () => {
  it("opens the booking requests for a new request", () => {
    expect(
      getNotificationRoute({
        type: "new_request",
        appointmentId: "a1",
        workspaceId: "w1",
      }),
    ).toEqual({ kind: "bookingRequests" });
  });

  it.each([
    "customer_cancelled",
    "customer_confirmed",
    "new_confirmed_booking",
  ])("opens the day view for %s", (type) => {
    expect(
      getNotificationRoute({ type, appointmentId: "a1", workspaceId: "w1" }),
    ).toEqual({ kind: "today" });
  });

  it("opens today for the morning summary", () => {
    expect(
      getNotificationRoute({ type: "morning_summary", workspaceId: "w1" }),
    ).toEqual({ kind: "today" });
  });

  it("opens the payload date for close-day, even if it is not today", () => {
    expect(
      getNotificationRoute({
        type: "close_day",
        date: "2030-01-14",
        workspaceId: "w1",
      }),
    ).toEqual({ kind: "day", date: "2030-01-14" });
  });

  it.each([undefined, "", "14.01.2030", "2030-02-31", 20300114, null])(
    "falls back to today for close-day with date %s",
    (date) => {
      expect(getNotificationRoute({ type: "close_day", date })).toEqual({
        kind: "today",
      });
    },
  );

  it("ignores unknown, malformed and empty payloads", () => {
    expect(getNotificationRoute({ type: "marketing" })).toBeNull();
    expect(getNotificationRoute({ type: 5 })).toBeNull();
    expect(getNotificationRoute(null)).toBeNull();
    expect(getNotificationRoute("new_request")).toBeNull();
    expect(getNotificationRoute(undefined)).toBeNull();
  });
});

describe("getNotificationsRowState", () => {
  it("maps permission status to the profile row state", () => {
    expect(getNotificationsRowState("granted")).toBe("on");
    expect(getNotificationsRowState("denied")).toBe("denied");
    expect(getNotificationsRowState("undetermined")).toBe("undetermined");
    expect(getNotificationsRowState("unavailable")).toBe("unavailable");
  });
});

describe("shouldRequestPermission", () => {
  it("asks only when the user has not been asked yet", () => {
    expect(shouldRequestPermission("undetermined")).toBe(true);
    expect(shouldRequestPermission("granted")).toBe(false);
    expect(shouldRequestPermission("denied")).toBe(false);
    expect(shouldRequestPermission("unavailable")).toBe(false);
  });
});

describe("clampBadgeCount", () => {
  it("keeps whole non-negative counts", () => {
    expect(clampBadgeCount(0)).toBe(0);
    expect(clampBadgeCount(7)).toBe(7);
    expect(clampBadgeCount(3.9)).toBe(3);
  });

  it("falls back to 0 for invalid values and caps huge counts", () => {
    expect(clampBadgeCount(-2)).toBe(0);
    expect(clampBadgeCount(Number.NaN)).toBe(0);
    expect(clampBadgeCount(null)).toBe(0);
    expect(clampBadgeCount(5000)).toBe(999);
  });
});
