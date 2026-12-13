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
  | { readonly kind: "today" };

const maxBadgeCount = 999;

/**
 * Maps the `data` of a master push to where the app should go. Unknown payloads
 * return null so a malformed or future notification type is simply ignored.
 * Customer cancel/confirm events open the day view, where the appointment is.
 */
export function getNotificationRoute(data: unknown): NotificationRoute | null {
  if (typeof data !== "object" || data === null) return null;
  const type = (data as { readonly type?: unknown }).type;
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
