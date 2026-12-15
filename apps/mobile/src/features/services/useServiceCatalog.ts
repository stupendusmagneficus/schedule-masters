import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { Service } from "../../types";
import { workspaceReloads } from "../realtime/reloadCoalescer";
import { createInFlightLoads } from "../workspace/inFlightLoads";
import {
  archiveService,
  createService,
  listServices,
  restoreService,
  type ServiceDraft,
  type ServiceSortOrderChange,
  suggestServiceTranslations,
  updateService,
  updateServiceSortOrders,
} from "./serviceCatalog";

type ServiceClient = SupabaseClient<Database> | null;

export type ServiceCatalogController = ReturnType<typeof useServiceCatalog>;

export function useServiceCatalog({
  client,
  initialServices = [],
  workspaceId,
}: {
  readonly client: ServiceClient;
  readonly initialServices?: readonly Service[];
  readonly workspaceId: string;
}) {
  const [services, setServices] = useState<Service[]>([...initialServices]);
  const [isLoading, setLoading] = useState(Boolean(client));
  const [isSaving, setSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const loadGeneration = useRef(0);
  const hasLoaded = useRef(false);
  const loadedWorkspace = useRef(workspaceId);
  const inFlight = useRef(createInFlightLoads());

  const loadWith = useCallback(
    async (fresh: boolean) => {
      if (fresh) workspaceReloads.markExplicit("services");
      if (loadedWorkspace.current !== workspaceId) {
        loadedWorkspace.current = workspaceId;
        hasLoaded.current = false;
      }
      const generation = ++loadGeneration.current;
      if (!client) {
        if (generation === loadGeneration.current) setLoading(false);
        return;
      }

      // Keep rendering the loaded list while it reloads quietly.
      if (!hasLoaded.current) setLoading(true);
      setError(null);
      try {
        const nextServices = await inFlight.current.run(
          `${workspaceId}`,
          () => listServices(client, workspaceId),
          { fresh },
        );
        if (generation === loadGeneration.current) {
          hasLoaded.current = true;
          setServices(nextServices);
        }
      } catch (nextError) {
        if (generation === loadGeneration.current) setError(toError(nextError));
      } finally {
        if (generation === loadGeneration.current) setLoading(false);
      }
    },
    [client, workspaceId],
  );
  const load = useCallback(() => loadWith(true), [loadWith]);

  useEffect(() => {
    void loadWith(false);
  }, [loadWith]);

  const mutate = useCallback(
    async (operation: () => Promise<Service> | Promise<void>) => {
      setSaving(true);
      setError(null);
      try {
        await operation();
        await load();
      } catch (nextError) {
        const normalizedError = toError(nextError);
        setError(normalizedError);
        throw normalizedError;
      } finally {
        setSaving(false);
      }
    },
    [load],
  );

  const create = useCallback(
    (draft: ServiceDraft) => {
      if (!client)
        return Promise.reject(new Error("Supabase is not configured"));
      return mutate(() => createService(client, workspaceId, draft));
    },
    [client, mutate, workspaceId],
  );

  const update = useCallback(
    (serviceId: string, draft: ServiceDraft) => {
      if (!client)
        return Promise.reject(new Error("Supabase is not configured"));
      return mutate(() => updateService(client, workspaceId, serviceId, draft));
    },
    [client, mutate, workspaceId],
  );

  const archive = useCallback(
    (serviceId: string) => {
      if (!client)
        return Promise.reject(new Error("Supabase is not configured"));
      return mutate(() => archiveService(client, workspaceId, serviceId));
    },
    [client, mutate, workspaceId],
  );

  const restore = useCallback(
    (serviceId: string) => {
      if (!client)
        return Promise.reject(new Error("Supabase is not configured"));
      return mutate(() => restoreService(client, workspaceId, serviceId));
    },
    [client, mutate, workspaceId],
  );

  const reorder = useCallback(
    (changes: readonly ServiceSortOrderChange[]) => {
      if (!client)
        return Promise.reject(new Error("Supabase is not configured"));
      return mutate(() =>
        updateServiceSortOrders(client, workspaceId, changes),
      );
    },
    [client, mutate, workspaceId],
  );

  const translate = useCallback(
    (
      draft: Pick<
        ServiceDraft,
        "category" | "description" | "name" | "sourceLocale"
      >,
    ) => {
      if (!client)
        return Promise.reject(new Error("Supabase is not configured"));
      return suggestServiceTranslations(client, workspaceId, draft);
    },
    [client, workspaceId],
  );

  const activeServices = useMemo(
    () =>
      services.filter((service) => service.is_active && !service.archived_at),
    [services],
  );

  return {
    activeServices,
    archive,
    create,
    error,
    isLoading,
    isSaving,
    load,
    reorder,
    restore,
    services,
    translate,
    update,
  };
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error("Service request failed");
}
