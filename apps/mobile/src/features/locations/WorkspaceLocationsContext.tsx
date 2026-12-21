import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  listWorkspaceLocations,
  type WorkspaceLocation,
} from "./workspaceLocations";

export type WorkspaceLocationsValue = {
  readonly hasLoaded: boolean;
  readonly locations: readonly WorkspaceLocation[];
  readonly reload: () => Promise<void>;
};

const emptyValue: WorkspaceLocationsValue = {
  hasLoaded: false,
  locations: [],
  reload: async () => undefined,
};

const WorkspaceLocationsContext =
  createContext<WorkspaceLocationsValue>(emptyValue);

/**
 * Loads the master's places once for the dashboard, so calendar cards,
 * booking forms and settings read the same list without prop drilling.
 */
export function WorkspaceLocationsProvider({
  children,
  client,
  workspaceId,
}: {
  readonly children: ReactNode;
  readonly client: SupabaseClient<Database> | null;
  readonly workspaceId: string;
}) {
  const [locations, setLocations] = useState<readonly WorkspaceLocation[]>([]);
  const [hasLoaded, setLoaded] = useState(false);
  const generation = useRef(0);

  const reload = useCallback(async () => {
    const current = ++generation.current;
    if (!client) {
      setLocations([]);
      setLoaded(true);
      return;
    }
    try {
      const next = await listWorkspaceLocations(client, workspaceId);
      if (current === generation.current) {
        setLocations(next);
        setLoaded(true);
      }
    } catch {
      // Places are optional labels: a failed load leaves cards uncoloured.
      if (current === generation.current) setLoaded(true);
    }
  }, [client, workspaceId]);

  useEffect(() => {
    setLocations([]);
    setLoaded(false);
    void reload();
  }, [reload]);

  const value = useMemo(
    () => ({ hasLoaded, locations, reload }),
    [hasLoaded, locations, reload],
  );

  return (
    <WorkspaceLocationsContext.Provider value={value}>
      {children}
    </WorkspaceLocationsContext.Provider>
  );
}

export function useWorkspaceLocations(): WorkspaceLocationsValue {
  return useContext(WorkspaceLocationsContext);
}
