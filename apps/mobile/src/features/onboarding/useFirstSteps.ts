import { useCallback, useEffect, useState } from "react";

import {
  type FirstStepsState,
  loadFirstStepsState,
  saveFirstStepsState,
} from "./firstStepsStorage";

/** Remembers on this device what the master did from the first-steps card. */
export function useFirstSteps(workspaceId: string, enabled: boolean) {
  const [state, setState] = useState<FirstStepsState | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setState(null);
    void loadFirstStepsState(workspaceId).then((loaded) => {
      if (active) setState(loaded);
    });
    return () => {
      active = false;
    };
  }, [enabled, workspaceId]);

  const update = useCallback(
    (patch: Partial<FirstStepsState>) => {
      setState((current) => {
        if (!current) return current;
        const next = { ...current, ...patch };
        void saveFirstStepsState(workspaceId, next);
        return next;
      });
    },
    [workspaceId],
  );

  return {
    /** Null until loaded, so nothing flashes on screen. */
    state,
    markLinkShared: useCallback(
      () => update({ hasSharedLink: true }),
      [update],
    ),
    dismiss: useCallback(() => update({ dismissed: true }), [update]),
    dismissPushPrimer: useCallback(
      () => update({ pushPrimerDismissedAt: new Date().toISOString() }),
      [update],
    ),
  };
}
