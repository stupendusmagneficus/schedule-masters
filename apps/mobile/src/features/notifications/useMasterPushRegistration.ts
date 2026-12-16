import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import {
  getPermissionStatus,
  requestPermission,
  setForegroundHandler,
} from "../../lib/pushNotifications";
import { registerThisDevice } from "./masterPush";
import {
  getNotificationsRowState,
  type NotificationsRowState,
  type PushPermissionStatus,
} from "./masterPushState";

type Params = {
  readonly client: SupabaseClient<Database> | null;
  readonly enabled: boolean;
};

/**
 * Registers this device's push token on every app start when notifications
 * are allowed. The permission itself is asked by `enable`, after the app has
 * explained why (first-steps primer or the Profile row). Also re-reads the
 * permission when the app returns to the foreground, so the Profile row is
 * right after the user came back from iOS Settings.
 */
export function useMasterPushRegistration({ client, enabled }: Params) {
  const [status, setStatus] = useState<PushPermissionStatus>("unavailable");
  const statusRef = useRef(status);
  statusRef.current = status;

  useEffect(() => {
    if (!client || !enabled) return;
    let active = true;
    void (async () => {
      await setForegroundHandler();
      const current = await getPermissionStatus();
      if (!active) return;
      setStatus(current);
      if (current === "granted") await registerThisDevice(client);
    })();
    return () => {
      active = false;
    };
  }, [client, enabled]);

  useEffect(() => {
    if (!client || !enabled) return;
    let active = true;
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active") return;
      void getPermissionStatus().then((current) => {
        if (!active) return;
        // Only register when the user just enabled notifications in Settings.
        const justGranted =
          current === "granted" && statusRef.current !== "granted";
        setStatus(current);
        if (justGranted) void registerThisDevice(client);
      });
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [client, enabled]);

  /** Profile row action: ask when undetermined and register when granted. */
  const enable = useCallback(async () => {
    if (!client) return;
    const current = await requestPermission();
    setStatus(current);
    if (current === "granted") await registerThisDevice(client);
  }, [client]);

  const rowState: NotificationsRowState = getNotificationsRowState(status);
  return { enable, rowState, status };
}
