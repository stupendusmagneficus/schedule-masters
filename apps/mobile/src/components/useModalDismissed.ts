import { useEffect, useRef } from "react";
import { Platform } from "react-native";

import { createModalDismissal } from "../utils/modalDismissal";

// Native iOS dismissal of a sheet or a full-screen slide takes ~300–500 ms.
const fallbackMs = 700;

/**
 * Calls `onDismissed` after a native `Modal` whose `visible` prop went from
 * true to false is fully gone. Pass the returned handler to `Modal.onDismiss`.
 */
export function useModalDismissed(
  presented: boolean,
  onDismissed: (() => void) | undefined,
): () => void {
  const callback = useRef(onDismissed);
  callback.current = onDismissed;
  const wasPresented = useRef(presented);
  const pending = useRef<ReturnType<typeof createModalDismissal> | null>(null);

  useEffect(() => {
    if (presented) {
      pending.current?.abandon();
      pending.current = null;
    } else if (wasPresented.current) {
      const dismissal = createModalDismissal(
        () => callback.current?.(),
        // Web and Android have no native presentation to wait for.
        Platform.OS === "ios" ? fallbackMs : 0,
      );
      pending.current = dismissal;
    }
    wasPresented.current = presented;
  }, [presented]);

  useEffect(() => () => pending.current?.abandon(), []);

  return () => {
    pending.current?.settle();
    pending.current = null;
  };
}
