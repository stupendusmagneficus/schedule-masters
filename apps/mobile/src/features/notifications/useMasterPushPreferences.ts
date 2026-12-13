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

// Last known switches per workspace, so reopening Profile shows them at once
// instead of popping the rows in after a refetch (pilot feedback 13.12).
const cachedPreferences = new Map<string, MasterPushPreferences>();

/** The switches as the server creates them, shown until the first load. */
export const defaultMasterPushPreferences: MasterPushPreferences = {
  closeDay: true,
  morningSummary: true,
};

/**
 * The master's switches for the two day pushes. Unknown (null) until loaded
 * the first time; later loads refresh the cached value in place. A change is
 * shown at once and rolled back if saving fails.
 */
export function useMasterPushPreferences({
  client,
  enabled,
  workspaceId,
}: Params) {
  const [preferences, setPreferencesState] =
    useState<MasterPushPreferences | null>(
      () => cachedPreferences.get(workspaceId) ?? null,
    );
  const setPreferences = useCallback(
    (
      next:
        | MasterPushPreferences
        | ((
            current: MasterPushPreferences | null,
          ) => MasterPushPreferences | null),
    ) => {
      setPreferencesState((current) => {
        const value = typeof next === "function" ? next(current) : next;
        if (value) cachedPreferences.set(workspaceId, value);
        return value;
      });
    },
    [workspaceId],
  );

  useEffect(() => {
    if (!client || !enabled) return;
    let active = true;
    setPreferencesState(cachedPreferences.get(workspaceId) ?? null);
    getMasterPushPreferences(client, workspaceId)
      .then((value) => {
        if (active) setPreferences(value);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [client, enabled, setPreferences, workspaceId]);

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
    [client, setPreferences, workspaceId],
  );

  return { change, preferences };
}
