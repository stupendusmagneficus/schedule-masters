import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { workspaceReloads } from "../realtime/reloadCoalescer";
import { createInFlightLoads } from "../workspace/inFlightLoads";
import { createWorkspaceRequestGuard } from "../workspace/workspaceRequestGuard";
import {
  listMasterPendingBookingRequests,
  type MasterPendingBookingRequest,
} from "./bookingRequests";

type UseBookingRequestsParams = {
  readonly client: SupabaseClient<Database> | null;
  readonly enabled: boolean;
  readonly workspaceId: string;
};

export function useBookingRequests({
  client,
  enabled,
  workspaceId,
}: UseBookingRequestsParams) {
  const [requests, setRequests] = useState<MasterPendingBookingRequest[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(client && enabled));
  const [loadedWorkspaceId, setLoadedWorkspaceId] = useState<string | null>(
    null,
  );
  const [requestGuard] = useState(createWorkspaceRequestGuard);
  const hasCurrentWorkspaceData = loadedWorkspaceId === workspaceId;

  const [inFlight] = useState(createInFlightLoads);

  const loadWith = useCallback(
    async (fresh: boolean) => {
      if (fresh) workspaceReloads.markExplicit("bookingRequests");
      const requestId = requestGuard.begin();
      if (!client) {
        if (requestGuard.isCurrent(requestId)) {
          setRequests([]);
          setError(null);
          setIsLoading(false);
          setLoadedWorkspaceId(null);
        }
        return;
      }

      if (!hasCurrentWorkspaceData) setIsLoading(true);
      setError(null);
      try {
        const nextRequests = await inFlight.run(
          workspaceId,
          () => listMasterPendingBookingRequests(client, workspaceId),
          { fresh },
        );
        if (requestGuard.isCurrent(requestId)) {
          setRequests(nextRequests);
          setLoadedWorkspaceId(workspaceId);
        }
      } catch (loadError) {
        if (requestGuard.isCurrent(requestId)) {
          setError(loadError instanceof Error ? loadError.message : "unknown");
        }
      } finally {
        if (requestGuard.isCurrent(requestId)) setIsLoading(false);
      }
    },
    [client, hasCurrentWorkspaceData, inFlight, requestGuard, workspaceId],
  );
  const reload = useCallback(() => loadWith(true), [loadWith]);
  const reloadRef = useRef(reload);

  useEffect(() => {
    if (enabled && !hasCurrentWorkspaceData) void loadWith(false);
  }, [enabled, hasCurrentWorkspaceData, loadWith]);

  useEffect(() => {
    reloadRef.current = reload;
  }, [reload]);

  useEffect(() => {
    if (!client) return;
    let wasActive = AppState.currentState === "active";
    const subscription = AppState.addEventListener("change", (nextState) => {
      const resumed = nextState === "active" && !wasActive;
      wasActive = nextState === "active";
      if (resumed) void reloadRef.current();
    });
    return () => subscription.remove();
  }, [client]);

  useEffect(
    () => () => {
      requestGuard.invalidate(requestGuard.begin());
    },
    [requestGuard],
  );

  return {
    error: hasCurrentWorkspaceData ? error : null,
    hasLoaded: hasCurrentWorkspaceData,
    isLoading: isLoading && !hasCurrentWorkspaceData,
    reload,
    requests: hasCurrentWorkspaceData ? requests : [],
  };
}
