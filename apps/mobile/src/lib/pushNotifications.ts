import { Linking, Platform } from "react-native";

import type { PushPermissionStatus } from "../features/notifications/masterPushState";

/**
 * Thin adapter around expo-notifications. Every function is a safe no-op on web
 * (react-native-web / Playwright) and never throws on simulators or builds
 * without APNs credentials.
 */

export type NotificationResponseEvent = {
  /** Stable per user tap, used to avoid handling the same response twice. */
  readonly id: string;
  readonly data: unknown;
};

const isNative = Platform.OS === "ios" || Platform.OS === "android";

async function load() {
  return import("expo-notifications");
}

type NotificationResponseLike = {
  readonly actionIdentifier: string;
  readonly notification: {
    readonly request: {
      readonly identifier: string;
      readonly content: { readonly data?: unknown };
    };
  };
};

function toEvent(
  response: NotificationResponseLike,
): NotificationResponseEvent {
  return {
    id: `${response.notification.request.identifier}:${response.actionIdentifier}`,
    data: response.notification.request.content.data,
  };
}

export async function getPermissionStatus(): Promise<PushPermissionStatus> {
  if (!isNative) return "unavailable";
  try {
    const Notifications = await load();
    const permission = await Notifications.getPermissionsAsync();
    if (
      permission.granted ||
      permission.ios?.status ===
        Notifications.IosAuthorizationStatus.PROVISIONAL
    ) {
      return "granted";
    }
    return permission.status === Notifications.PermissionStatus.DENIED
      ? "denied"
      : "undetermined";
  } catch {
    return "unavailable";
  }
}

export async function requestPermission(): Promise<PushPermissionStatus> {
  if (!isNative) return "unavailable";
  try {
    const Notifications = await load();
    await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowBadge: true, allowSound: true },
    });
  } catch {
    // Fall through: report whatever the system says now.
  }
  return getPermissionStatus();
}

/** Returns the Expo push token, or null when it cannot be obtained. */
export async function getExpoPushToken(
  projectId: string | null,
): Promise<string | null> {
  if (!isNative || !projectId) return null;
  try {
    const Notifications = await load();
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return data || null;
  } catch {
    return null;
  }
}

export async function setBadgeCount(count: number): Promise<void> {
  if (!isNative) return;
  try {
    const Notifications = await load();
    await Notifications.setBadgeCountAsync(count);
  } catch {
    // The badge is cosmetic.
  }
}

/** Show a banner, list entry and sound for pushes that arrive in the foreground. */
export async function setForegroundHandler(): Promise<void> {
  if (!isNative) return;
  try {
    const Notifications = await load();
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  } catch {
    // Without a handler iOS simply stays silent in the foreground.
  }
}

/** Returns an unsubscribe function. */
export function addNotificationResponseListener(
  listener: (event: NotificationResponseEvent) => void,
): () => void {
  if (!isNative) return () => undefined;
  let removed = false;
  let remove: (() => void) | null = null;
  void load()
    .then((Notifications) => {
      const subscription =
        Notifications.addNotificationResponseReceivedListener((response) =>
          listener(toEvent(response)),
        );
      if (removed) subscription.remove();
      else remove = () => subscription.remove();
    })
    .catch(() => undefined);
  return () => {
    removed = true;
    remove?.();
  };
}

/** The tap that cold-started the app, if any. */
export async function getLastNotificationResponse(): Promise<NotificationResponseEvent | null> {
  if (!isNative) return null;
  try {
    const Notifications = await load();
    const response = Notifications.getLastNotificationResponse();
    return response ? toEvent(response) : null;
  } catch {
    return null;
  }
}

export async function openSystemSettings(): Promise<void> {
  if (!isNative) return;
  try {
    await Linking.openSettings();
  } catch {
    // Nothing else to do if Settings cannot be opened.
  }
}
