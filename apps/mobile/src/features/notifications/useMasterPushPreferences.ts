import {
  type Database,
  getMasterPushPreferences,
  type MasterPushPreferences,
  setMasterPushPreferences,
} from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useState } from "react";

type Params = {
  readonly client: SupabaseClient<Database> | null;
  readonly enabled: boolean;
  readonly workspaceId: string;
};

/**
 * The master's switches for the two day pushes. Unknown (null) until loaded;
 * a change is shown at once and rolled back if saving fails.
 */
export function useMasterPushPreferences({
  client,
  enabled,
  workspaceId,
}: Params) {
  const [preferences, setPreferences] = useState<MasterPushPreferences | null>(
    null,
  );

  useEffect(() => {
    if (!client || !enabled) return;
    let active = true;
    setPreferences(null);
    getMasterPushPreferences(client, workspaceId)
      .then((value) => {
        if (active) setPreferences(value);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [client, enabled, workspaceId]);

  const change = useCallback(
    (changes: Partial<MasterPushPreferences>) => {
      if (!client) return;
      setPreferences((current) =>
        current ? { ...current, ...changes } : current,
      );
      setMasterPushPreferences(client, workspaceId, changes)
        .then(setPreferences)
        .catch(() => {
          getMasterPushPreferences(client, workspaceId)
            .then(setPreferences)
            .catch(() => undefined);
        });
    },
    [client, workspaceId],
  );

  return { change, preferences };
}
