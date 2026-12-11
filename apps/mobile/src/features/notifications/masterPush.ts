import {
  registerMasterPushDevice,
  unregisterMasterPushDevice,
} from "@schedule-app/api";
import Constants from "expo-constants";
import { Platform } from "react-native";

import { getExpoPushToken } from "../../lib/pushNotifications";

type PushClient = Parameters<typeof registerMasterPushDevice>[0];

const unregisterTimeoutMs = 1500;

// The token of this device once registered, so sign-out can remove it.
let registeredToken: string | null = null;

function getEasProjectId(): string | null {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  return typeof projectId === "string" ? projectId : null;
}

/**
 * Fetches the Expo push token and stores it for the signed-in master. Runs on
 * every app start because the token can rotate. Never throws: without APNs
 * credentials (simulator, build without the key) it just does nothing.
 */
export async function registerThisDevice(client: PushClient): Promise<void> {
  if (Platform.OS !== "ios" && Platform.OS !== "android") return;
  try {
    const token = await getExpoPushToken(getEasProjectId());
    if (!token) return;
    await registerMasterPushDevice(client, {
      appVersion: Constants.expoConfig?.version ?? null,
      platform: Platform.OS,
      token,
    });
    registeredToken = token;
  } catch {
    // Registration is retried on the next app start.
  }
}

/**
 * Best-effort removal of this device's token before sign-out. Gives up after a
 * short timeout so signing out is never blocked by a slow network.
 */
export async function unregisterThisDevice(
  client: PushClient,
  timeoutMs: number = unregisterTimeoutMs,
): Promise<void> {
  const token = registeredToken;
  if (!token) return;
  registeredToken = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      unregisterMasterPushDevice(client, token),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, timeoutMs);
      }),
    ]);
  } catch {
    // The server also drops tokens that Expo reports as invalid.
  } finally {
    clearTimeout(timer);
  }
}
