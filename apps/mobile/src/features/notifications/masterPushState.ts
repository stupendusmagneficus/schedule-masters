export type PushPermissionStatus =
  | "granted"
  | "denied"
  | "undetermined"
  | "unavailable";

export type NotificationsRowState =
  | "on"
  | "denied"
  | "undetermined"
  | "unavailable";

export type NotificationRoute =
  | { readonly kind: "bookingRequests" }
  | { readonly kind: "today" }
  | { readonly kind: "day"; readonly date: string };

const maxBadgeCount = 999;

function isPayloadDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value)
  );
}

/**
 * Maps the `data` of a master push to where the app should go. Unknown payloads
 * return null so a malformed or future notification type is simply ignored.
 * Customer cancel/confirm events open the day view, where the appointment is.
 */
export function getNotificationRoute(data: unknown): NotificationRoute | null {
  if (typeof data !== "object" || data === null) return null;
  const { type, date } = data as {
    readonly date?: unknown;
    readonly type?: unknown;
  };
  // The morning summary is about today. "Close the day" opens the day in its
  // payload, so a tap the next morning lands on the day with unclosed visits.
  if (type === "morning_summary") return { kind: "today" };
  if (type === "close_day") {
    return isPayloadDate(date) ? { kind: "day", date } : { kind: "today" };
  }
  if (type === "new_request") return { kind: "bookingRequests" };
  // An automatically confirmed booking is already on the calendar.
  if (
    type === "customer_cancelled" ||
    type === "customer_confirmed" ||
    type === "new_confirmed_booking"
  ) {
    return { kind: "today" };
  }
  return null;
}

export function getNotificationsRowState(
  status: PushPermissionStatus,
): NotificationsRowState {
  return status === "granted" ? "on" : status;
}

export function shouldRequestPermission(status: PushPermissionStatus): boolean {
  return status === "undetermined";
}

export function clampBadgeCount(count: number | null): number {
  if (count === null || !Number.isFinite(count) || count < 0) return 0;
  return Math.min(Math.floor(count), maxBadgeCount);
}
