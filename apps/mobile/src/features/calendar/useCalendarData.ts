import type { Database } from "@schedule-app/api";
import {
  formatAccessibleDate,
  formatCompactDate,
  formatCompactDateRange,
  type SupportedLocale,
} from "@schedule-app/i18n";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import {
  type AvailabilityOverrideDraft,
  clearAvailabilityDateOverride,
  saveAvailabilityDateOverride,
  saveAvailabilityDateOverrides,
} from "../availability/dateOverrides";
import {
  createPersonalBlock,
  deletePersonalBlock,
  type PersonalBlockDraft,
  updatePersonalBlock,
} from "../availability/personalBlocks";
import {
  saveWeeklyAvailability,
  type WeeklyAvailabilityDraft,
} from "../availability/weeklySchedule";
import { workspaceReloads } from "../realtime/reloadCoalescer";
import { createWorkspaceRequestGuard } from "../workspace/workspaceRequestGuard";
import {
  type CalendarDateRange,
  type CalendarView,
  getCalendarDateRange,
  getTodayCalendarDate,
  isCalendarDate,
  moveCalendarDate,
} from "./calendar";
import type { CalendarData } from "./calendarData";
import {
  hasCachedCalendarData,
  invalidateCalendarDataCache,
  loadCachedCalendarData,
  markCalendarDataStale,
  peekCachedCalendarData,
} from "./calendarDataCache";
import { getCalendarLoadPlan } from "./calendarLoadPlan";
import { getCalendarNavigationLoad } from "./calendarNavigationLoad";
import { getNeighbourRanges, prefetchRanges } from "./calendarPrefetch";

type UseCalendarDataParams = {
  readonly client: SupabaseClient<Database> | null;
  readonly initialDate?: string;
  readonly initialView?: CalendarView;
  readonly timezone: string;
  readonly workspaceId: string;
};

function invokeLatestReload(ref: { readonly current: () => Promise<void> }) {
  void ref.current();
}

export type CalendarDataController = CalendarData & {
  readonly error: string | null;
  readonly goToNext: () => void;
  readonly goToPrevious: () => void;
  readonly goToToday: () => void;
  readonly goToDay: (date: string) => void;
  readonly goToTodayDay: () => void;
  readonly isLoading: boolean;
  readonly isRefreshing: boolean;
  /** True when the current range failed to load; data is not a free day. */
  readonly loadFailed: boolean;
  readonly isSaving: boolean;
  readonly range: CalendarDateRange;
  readonly reload: () => Promise<void>;
  readonly removeBlock: (blockId: string) => Promise<void>;
  readonly saveBlock: (draft: PersonalBlockDraft) => Promise<void>;
  readonly saveDateOverride: (
    draft: AvailabilityOverrideDraft,
  ) => Promise<void>;
  readonly saveDateOverrides: (
    drafts: readonly AvailabilityOverrideDraft[],
  ) => Promise<void>;
  readonly saveWeeklyAvailability: (
    drafts: readonly WeeklyAvailabilityDraft[],
  ) => Promise<void>;
  readonly clearDateOverride: (date: string) => Promise<void>;
  readonly updateBlock: (
    blockId: string,
    draft: PersonalBlockDraft,
  ) => Promise<void>;
  readonly selectedDate: string;
  readonly setSelectedDate: (date: string) => void;
  readonly setView: (view: CalendarView) => void;
  readonly view: CalendarView;
};

export function useCalendarData({
  client,
  initialDate,
  initialView = "day",
  timezone,
  workspaceId,
}: UseCalendarDataParams): CalendarDataController {
  const [selectedDate, setSelectedDateState] = useState(
    () => initialDate ?? getTodayCalendarDate(timezone),
  );
  const [view, setViewState] = useState<CalendarView>(initialView);
  const [data, setData] = useState<CalendarData>({
    appointments: [],
    blocks: [],
    dateOverrides: [],
  });
  const hasLoadedRangeRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isLoading, setIsLoading] = useState(Boolean(client));
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [requestGuard] = useState(createWorkspaceRequestGuard);
  const [operationGuard] = useState(createWorkspaceRequestGuard);
  const range = useMemo(
    () => getCalendarDateRange(selectedDate, view),
    [selectedDate, view],
  );

  const prefetchToken = useRef(0);
  const loadCurrentRange = useCallback(
    async (refresh = false) => {
      const requestId = requestGuard.begin();
      prefetchToken.current += 1;
      const token = prefetchToken.current;
      const startNeighbourPrefetch = () => {
        if (!client || view === "month") return;
        void prefetchRanges(getNeighbourRanges(selectedDate, view), {
          isCached: (neighbour) =>
            hasCachedCalendarData(client, workspaceId, timezone, neighbour),
          isCancelled: () => prefetchToken.current !== token,
          load: (neighbour) =>
            loadCachedCalendarData(client, workspaceId, timezone, neighbour),
        });
      };
      setLoadFailed(false);

      if (refresh && client) {
        // Keep the cached data renderable; it just must not count as fresh.
        markCalendarDataStale(client, workspaceId);
      }

      if (view === "month") {
        if (requestGuard.isCurrent(requestId)) {
          setError(null);
          setIsLoading(false);
          setIsRefreshing(false);
          hasLoadedRangeRef.current = false;
        }
        return;
      }

      if (!client) {
        if (requestGuard.isCurrent(requestId)) {
          setData({ appointments: [], blocks: [], dateOverrides: [] });
          setIsLoading(false);
          setIsRefreshing(false);
          hasLoadedRangeRef.current = false;
        }
        return;
      }

      const cached = peekCachedCalendarData(
        client,
        workspaceId,
        timezone,
        range,
      );
      const plan = getCalendarLoadPlan({
        cached: cached ? { isStale: cached.isStale } : null,
        hasDisplayedData: hasLoadedRangeRef.current,
        refresh,
      });
      if (cached) {
        // Stale-while-revalidate: show what we have right away.
        setData(cached.data);
        setError(null);
        hasLoadedRangeRef.current = true;
      } else if (!plan.refreshing) {
        setData({ appointments: [], blocks: [], dateOverrides: [] });
        hasLoadedRangeRef.current = false;
      }
      setIsLoading(plan.blockingSpinner);
      setIsRefreshing(plan.refreshing);
      if (!plan.fetch) {
        startNeighbourPrefetch();
        return;
      }
      if (!cached) setError(null);
      try {
        const nextData = await loadCachedCalendarData(
          client,
          workspaceId,
          timezone,
          range,
        );
        if (requestGuard.isCurrent(requestId)) {
          setData(nextData);
          setError(null);
          hasLoadedRangeRef.current = true;
          startNeighbourPrefetch();
        }
      } catch (loadError) {
        if (requestGuard.isCurrent(requestId)) {
          // A failed quiet revalidation keeps the data that is on screen.
          const message =
            loadError instanceof Error ? loadError.message : "unknown";
          if (refresh || !cached) setError(message);
          if (!cached && !plan.refreshing) setLoadFailed(true);
        }
      } finally {
        if (requestGuard.isCurrent(requestId)) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [client, range, requestGuard, selectedDate, timezone, view, workspaceId],
  );

  const reload = useCallback(() => {
    workspaceReloads.markExplicit("calendar");
    return loadCurrentRange(true);
  }, [loadCurrentRange]);
  const reloadRef = useRef(reload);
  reloadRef.current = reload;

  useEffect(() => {
    void loadCurrentRange();
    return () => {
      prefetchToken.current += 1;
      requestGuard.invalidate(requestGuard.begin());
      operationGuard.invalidate(operationGuard.begin());
    };
  }, [loadCurrentRange, operationGuard, requestGuard]);

  useEffect(() => {
    if (!client) return;
    let reloadTimeout: ReturnType<typeof setTimeout> | null = null;
    const { data: authSubscription } = client.auth.onAuthStateChange(
      (event) => {
        if (event !== "SIGNED_IN" && event !== "SIGNED_OUT") return;
        invalidateCalendarDataCache(client, workspaceId, undefined, false);
        setData({ appointments: [], blocks: [], dateOverrides: [] });
        hasLoadedRangeRef.current = false;
        setIsRefreshing(false);
        if (event === "SIGNED_IN") {
          reloadTimeout = setTimeout(() => invokeLatestReload(reloadRef), 0);
        } else {
          setIsLoading(false);
        }
      },
    );
    return () => {
      if (reloadTimeout) clearTimeout(reloadTimeout);
      authSubscription.subscription.unsubscribe();
    };
  }, [client, workspaceId]);

  useEffect(() => {
    if (!client) return;
    let wasActive = AppState.currentState === "active";
    const subscription = AppState.addEventListener("change", (nextState) => {
      const resumed = nextState === "active" && !wasActive;
      wasActive = nextState === "active";
      if (resumed) invokeLatestReload(reloadRef);
    });
    return () => subscription.remove();
  }, [client]);

  const saveBlock = useCallback(
    async (draft: PersonalBlockDraft) => {
      if (!client) return;
      const requestId = operationGuard.begin();
      setIsSaving(true);
      setError(null);
      try {
        await createPersonalBlock(client, workspaceId, draft);
        await reload();
      } catch (saveError) {
        if (operationGuard.isCurrent(requestId)) {
          setError(saveError instanceof Error ? saveError.message : "unknown");
        }
        throw saveError;
      } finally {
        if (operationGuard.isCurrent(requestId)) setIsSaving(false);
      }
    },
    [client, operationGuard, reload, workspaceId],
  );

  const removeBlock = useCallback(
    async (blockId: string) => {
      if (!client) return;
      const requestId = operationGuard.begin();
      setIsSaving(true);
      setError(null);
      try {
        await deletePersonalBlock(client, workspaceId, blockId);
        await reload();
      } catch (deleteError) {
        if (operationGuard.isCurrent(requestId)) {
          setError(
            deleteError instanceof Error ? deleteError.message : "unknown",
          );
        }
        throw deleteError;
      } finally {
        if (operationGuard.isCurrent(requestId)) setIsSaving(false);
      }
    },
    [client, operationGuard, reload, workspaceId],
  );

  const updateBlock = useCallback(
    async (blockId: string, draft: PersonalBlockDraft) => {
      if (!client) return;
      const requestId = operationGuard.begin();
      setIsSaving(true);
      setError(null);
      try {
        await updatePersonalBlock(client, workspaceId, blockId, draft);
        await reload();
      } catch (updateError) {
        if (operationGuard.isCurrent(requestId)) {
          setError(
            updateError instanceof Error ? updateError.message : "unknown",
          );
        }
        throw updateError;
      } finally {
        if (operationGuard.isCurrent(requestId)) setIsSaving(false);
      }
    },
    [client, operationGuard, reload, workspaceId],
  );

  const saveDateOverride = useCallback(
    async (draft: AvailabilityOverrideDraft) => {
      if (!client) return;
      const requestId = operationGuard.begin();
      setIsSaving(true);
      setError(null);
      try {
        await saveAvailabilityDateOverride(client, workspaceId, draft);
        await reload();
      } catch (saveError) {
        if (operationGuard.isCurrent(requestId)) {
          setError(saveError instanceof Error ? saveError.message : "unknown");
        }
        throw saveError;
      } finally {
        if (operationGuard.isCurrent(requestId)) setIsSaving(false);
      }
    },
    [client, operationGuard, reload, workspaceId],
  );

  const saveDateOverrides = useCallback(
    async (drafts: readonly AvailabilityOverrideDraft[]) => {
      if (!client) return;
      const requestId = operationGuard.begin();
      setIsSaving(true);
      setError(null);
      try {
        await saveAvailabilityDateOverrides(client, workspaceId, drafts);
        await reload();
      } catch (saveError) {
        if (operationGuard.isCurrent(requestId)) {
          setError(saveError instanceof Error ? saveError.message : "unknown");
        }
        throw saveError;
      } finally {
        if (operationGuard.isCurrent(requestId)) setIsSaving(false);
      }
    },
    [client, operationGuard, reload, workspaceId],
  );

  const clearDateOverride = useCallback(
    async (date: string) => {
      if (!client) return;
      const requestId = operationGuard.begin();
      setIsSaving(true);
      setError(null);
      try {
        await clearAvailabilityDateOverride(client, workspaceId, date);
        await reload();
      } catch (clearError) {
        if (operationGuard.isCurrent(requestId)) {
          setError(
            clearError instanceof Error ? clearError.message : "unknown",
          );
        }
        throw clearError;
      } finally {
        if (operationGuard.isCurrent(requestId)) setIsSaving(false);
      }
    },
    [client, operationGuard, reload, workspaceId],
  );

  const saveWeeklyAvailabilityRules = useCallback(
    async (drafts: readonly WeeklyAvailabilityDraft[]) => {
      if (!client) return;
      const requestId = operationGuard.begin();
      setIsSaving(true);
      setError(null);
      try {
        await saveWeeklyAvailability(client, workspaceId, drafts);
        invalidateCalendarDataCache(client, workspaceId);
        await reload();
      } catch (saveError) {
        if (operationGuard.isCurrent(requestId)) {
          setError(saveError instanceof Error ? saveError.message : "unknown");
        }
        throw saveError;
      } finally {
        if (operationGuard.isCurrent(requestId)) setIsSaving(false);
      }
    },
    [client, operationGuard, reload, workspaceId],
  );

  // Every date/view change goes through here so the loading flag always
  // matches a load that will really run (see getCalendarNavigationLoad).
  const navigateTo = useCallback(
    (nextDate: string, nextView: CalendarView) => {
      if (client) {
        const nextRange = getCalendarDateRange(nextDate, nextView);
        const cached = peekCachedCalendarData(
          client,
          workspaceId,
          timezone,
          nextRange,
        );
        const load = getCalendarNavigationLoad({
          currentRange: range,
          currentView: view,
          hasFreshData: Boolean(cached && !cached.isStale),
          hasStaleData: Boolean(cached?.isStale),
          nextRange,
          nextView,
        });
        // Render cached data (even stale) in the same frame as the new date so
        // the previous range never flashes; the range effect revalidates it.
        if (cached && nextView !== "month") setData(cached.data);
        setIsRefreshing(false);
        setIsLoading(load === "load");
        if (load === "refresh") void reloadRef.current();
      }
      setViewState(nextView);
      setSelectedDateState(nextDate);
    },
    [client, range, timezone, view, workspaceId],
  );
  const goToPrevious = useCallback(
    () => navigateTo(moveCalendarDate(selectedDate, view, -1), view),
    [navigateTo, selectedDate, view],
  );
  const goToNext = useCallback(
    () => navigateTo(moveCalendarDate(selectedDate, view, 1), view),
    [navigateTo, selectedDate, view],
  );
  const goToToday = useCallback(
    () => navigateTo(getTodayCalendarDate(timezone), view),
    [navigateTo, timezone, view],
  );
  const goToTodayDay = useCallback(
    () => navigateTo(getTodayCalendarDate(timezone), "day"),
    [navigateTo, timezone],
  );
  const goToDay = useCallback(
    (date: string) => {
      if (!isCalendarDate(date)) return;
      navigateTo(date, "day");
    },
    [navigateTo],
  );
  const setSelectedDate = useCallback(
    (date: string) => {
      if (!isCalendarDate(date)) return;
      navigateTo(date, view);
    },
    [navigateTo, view],
  );
  const setView = useCallback(
    (nextView: CalendarView) => navigateTo(selectedDate, nextView),
    [navigateTo, selectedDate],
  );

  return {
    ...data,
    error,
    clearDateOverride,
    goToNext,
    goToPrevious,
    goToToday,
    goToDay,
    goToTodayDay,
    isLoading,
    isRefreshing,
    isSaving,
    loadFailed,
    range,
    reload,
    removeBlock,
    saveBlock,
    saveDateOverride,
    saveDateOverrides,
    saveWeeklyAvailability: saveWeeklyAvailabilityRules,
    selectedDate,
    setSelectedDate,
    setView,
    updateBlock,
    view,
  };
}

export function getCalendarDateLabel(
  selectedDate: string,
  locale: SupportedLocale,
  timezone = "Europe/Prague",
): string {
  return formatCompactDate(new Date(`${selectedDate}T12:00:00.000Z`), locale, {
    timeZone: timezone,
  });
}

export function getCalendarWeekLabel(
  selectedDate: string,
  locale: SupportedLocale,
  timezone = "Europe/Prague",
): string {
  const range = getCalendarDateRange(selectedDate, "week");
  return formatCompactDateRange(
    new Date(`${range.fromDate}T12:00:00.000Z`),
    new Date(`${range.toDate}T12:00:00.000Z`),
    locale,
    { timeZone: timezone },
  );
}

export function getAccessibleCalendarLabel(
  selectedDate: string,
  view: "day" | "week",
  locale: SupportedLocale,
  timezone = "Europe/Prague",
): string {
  const range = getCalendarDateRange(selectedDate, view);
  const from = formatAccessibleDate(
    new Date(`${range.fromDate}T12:00:00.000Z`),
    locale,
    timezone,
  );
  if (range.fromDate === range.toDate) return from;
  return `${from} – ${formatAccessibleDate(
    new Date(`${range.toDate}T12:00:00.000Z`),
    locale,
    timezone,
  )}`;
}

export function getCalendarDayCount(range: CalendarDateRange): number {
  const from = new Date(`${range.fromDate}T00:00:00.000Z`).getTime();
  const to = new Date(`${range.toDate}T00:00:00.000Z`).getTime();
  return Math.round((to - from) / 86_400_000) + 1;
}
