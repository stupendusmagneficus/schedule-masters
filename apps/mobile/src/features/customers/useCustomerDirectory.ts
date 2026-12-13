import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  type CustomerProfile,
  type CustomerVisit,
  getCustomerProfile,
  listCustomerDirectory,
  listCustomerHistory,
} from "./customerDirectory";

type UseCustomerDirectoryProps = {
  readonly client: SupabaseClient<Database> | null;
  readonly directoryRefreshVersion: number;
  readonly workspaceId: string;
  readonly search: string;
  readonly historyRefreshVersion: number;
};

export function useCustomerDirectory({
  client,
  directoryRefreshVersion,
  workspaceId,
  search,
  historyRefreshVersion,
}: UseCustomerDirectoryProps) {
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [isLoading, setLoading] = useState(Boolean(client));
  const [error, setError] = useState(false);
  const [selectedCustomer, setSelectedCustomer] =
    useState<CustomerProfile | null>(null);
  const selectedCustomerId = selectedCustomer?.id;
  const [history, setHistory] = useState<CustomerVisit[]>([]);
  const [isHistoryLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  const [profileError, setProfileError] = useState(false);
  const profileRequest = useRef(0);
  const historyRequest = useRef(0);
  const directoryRequest = useRef(0);
  const hasLoaded = useRef(false);
  const loadedSearch = useRef<string | null>(null);
  const loadedWorkspace = useRef(workspaceId);
  const loadedClient = useRef(client);
  const previousHistoryRefreshVersion = useRef(historyRefreshVersion);
  const previousDirectoryRefreshVersion = useRef(directoryRefreshVersion);

  const reloadHistory = useCallback(async () => {
    if (!client || !selectedCustomerId) {
      historyRequest.current += 1;
      setHistory([]);
      setHistoryLoading(false);
      setHistoryError(false);
      return;
    }
    const request = ++historyRequest.current;
    setHistoryLoading(true);
    setHistoryError(false);
    try {
      const rows = await listCustomerHistory(
        client,
        workspaceId,
        selectedCustomerId,
      );
      if (historyRequest.current === request) setHistory(rows);
    } catch {
      if (historyRequest.current === request) setHistoryError(true);
    } finally {
      if (historyRequest.current === request) setHistoryLoading(false);
    }
  }, [client, selectedCustomerId, workspaceId]);

  const reload = useCallback(async () => {
    if (!client) {
      setCustomers([]);
      setLoading(false);
      return;
    }
    const request = ++directoryRequest.current;
    hasLoaded.current = true;
    // Same search already on screen: refresh quietly without a spinner.
    if (loadedSearch.current !== search) setLoading(true);
    setError(false);
    try {
      const rows = await listCustomerDirectory(client, workspaceId, search);
      if (directoryRequest.current === request) {
        setCustomers(rows);
        loadedSearch.current = search;
      }
    } catch {
      if (directoryRequest.current === request) setError(true);
    } finally {
      if (directoryRequest.current === request) setLoading(false);
    }
  }, [client, search, workspaceId]);

  useEffect(() => {
    if (
      loadedWorkspace.current !== workspaceId ||
      loadedClient.current !== client
    ) {
      loadedWorkspace.current = workspaceId;
      loadedClient.current = client;
      directoryRequest.current += 1;
      profileRequest.current += 1;
      setSelectedCustomer(null);
      hasLoaded.current = false;
      loadedSearch.current = null;
      setCustomers([]);
    }
    if (!client) {
      directoryRequest.current += 1;
      setCustomers([]);
      setLoading(false);
      hasLoaded.current = false;
      loadedSearch.current = null;
      return;
    }
    if (!hasLoaded.current) {
      void reload();
      return;
    }
    if (loadedSearch.current === search) return;

    const timeout = setTimeout(() => void reload(), 250);
    return () => clearTimeout(timeout);
  }, [client, reload, search, workspaceId]);

  const reloadProfile = useCallback(async () => {
    const request = ++profileRequest.current;
    if (!client || !selectedCustomerId) {
      setProfileError(false);
      return;
    }
    setProfileError(false);
    try {
      const profile = await getCustomerProfile(
        client,
        workspaceId,
        selectedCustomerId,
      );
      if (profileRequest.current !== request) return;
      setSelectedCustomer((current) =>
        current?.id === selectedCustomerId ? profile : current,
      );
    } catch {
      if (profileRequest.current === request) setProfileError(true);
    }
  }, [client, selectedCustomerId, workspaceId]);

  useEffect(() => {
    void reloadProfile();
    return () => {
      profileRequest.current += 1;
    };
  }, [reloadProfile]);

  useEffect(() => {
    if (!client || !selectedCustomerId) {
      historyRequest.current += 1;
      setHistory([]);
      setHistoryLoading(false);
      setHistoryError(false);
      return;
    }
    setHistory([]);
    void reloadHistory();
  }, [client, reloadHistory, selectedCustomerId]);

  useEffect(() => {
    if (previousDirectoryRefreshVersion.current === directoryRefreshVersion)
      return;
    previousDirectoryRefreshVersion.current = directoryRefreshVersion;
    void reload();
    void reloadProfile();
  }, [directoryRefreshVersion, reload, reloadProfile]);

  useEffect(() => {
    if (previousHistoryRefreshVersion.current === historyRefreshVersion) return;
    previousHistoryRefreshVersion.current = historyRefreshVersion;
    if (selectedCustomerId) void reloadHistory();
  }, [historyRefreshVersion, reloadHistory, selectedCustomerId]);

  return {
    customers,
    error,
    history,
    historyError,
    isHistoryLoading,
    isLoading,
    profileError,
    reload,
    reloadProfile,
    reloadHistory,
    selectedCustomer,
    selectCustomer: setSelectedCustomer,
  };
}
