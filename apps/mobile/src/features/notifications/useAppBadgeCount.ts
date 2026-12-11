import { useEffect } from "react";
import { AppState } from "react-native";

import { setBadgeCount } from "../../lib/pushNotifications";
import { clampBadgeCount } from "./masterPushState";

/**
 * Mirrors the pending booking request count onto the app icon badge: whenever
 * it changes and whenever the app returns to the foreground. `null` (count
 * unknown, e.g. a load error) leaves the badge untouched.
 */
export function useAppBadgeCount(count: number | null) {
  useEffect(() => {
    if (count === null) return;
    const badge = clampBadgeCount(count);
    void setBadgeCount(badge);
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") void setBadgeCount(badge);
    });
    return () => subscription.remove();
  }, [count]);
}
