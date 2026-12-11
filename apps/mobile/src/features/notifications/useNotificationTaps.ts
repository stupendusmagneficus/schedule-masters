import { useEffect, useRef } from "react";

import {
  addNotificationResponseListener,
  getLastNotificationResponse,
  type NotificationResponseEvent,
} from "../../lib/pushNotifications";
import {
  getNotificationRoute,
  type NotificationRoute,
} from "./masterPushState";

// Responses already handled, so a remount never replays the cold-start tap.
const handledResponseIds = new Set<string>();

/**
 * Calls `onRoute` for a tap on a master push, both while the app runs and for
 * the tap that launched it.
 */
export function useNotificationTaps(
  onRoute: (route: NotificationRoute) => void,
) {
  const callback = useRef(onRoute);
  callback.current = onRoute;

  useEffect(() => {
    function handle(event: NotificationResponseEvent) {
      if (handledResponseIds.has(event.id)) return;
      handledResponseIds.add(event.id);
      const route = getNotificationRoute(event.data);
      if (route) callback.current(route);
    }
    let active = true;
    void getLastNotificationResponse().then((event) => {
      if (active && event) handle(event);
    });
    const unsubscribe = addNotificationResponseListener(handle);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);
}
