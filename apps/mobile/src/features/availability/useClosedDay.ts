import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useRef, useState } from "react";
import type { WorkspaceAvailabilityRule } from "../../types";
import {
  type AvailabilityDateOverride,
  getEffectiveAvailability,
  getSuggestedOpeningHours,
  isValidAvailabilityOverrideDraft,
  listAvailabilityDateOverrides,
  saveAvailabilityDateOverride,
} from "./dateOverrides";

type UseClosedDayOptions = {
  readonly client: SupabaseClient<Database>;
  readonly date: string;
  readonly enabled: boolean;
  readonly onOpened: () => void;
  readonly rules: readonly WorkspaceAvailabilityRule[];
  readonly workspaceId: string;
};

type OpeningHours = ReturnType<typeof getSuggestedOpeningHours>;

type LoadedDay = {
  readonly date: string;
  /** Null when loading failed: the day is then never reported as closed. */
  readonly overrides: readonly AvailabilityDateOverride[] | null;
};

/** Tells whether a date is a day off and lets the master open just that day. */
export function useClosedDay({
  client,
  date,
  enabled,
  onOpened,
  rules,
  workspaceId,
}: UseClosedDayOptions) {
  const [loadedDay, setLoadedDay] = useState<LoadedDay | null>(null);
  const [isSaving, setSaving] = useState(false);
  const [failedDate, setFailedDate] = useState<string | null>(null);
  const [editedHours, setEditedHours] = useState<
    (OpeningHours & { readonly date: string }) | null
  >(null);
  const [openedVersion, setOpenedVersion] = useState(0);
  // The master may pick another date while a day is still being opened.
  const currentDate = useRef(date);
  currentDate.current = date;

  // Hours the master changed belong to one date; another one starts afresh.
  const hours: OpeningHours =
    editedHours?.date === date
      ? editedHours
      : getSuggestedOpeningHours(date, rules);
  const { endLocalTime, startLocalTime } = hours;

  useEffect(() => {
    if (!enabled || !date) return;
    let active = true;
    setLoadedDay(null);
    setEditedHours(null);
    setFailedDate(null);
    void listAvailabilityDateOverrides(client, workspaceId, date, date)
      .then((overrides) => {
        if (active) setLoadedDay({ date, overrides });
      })
      .catch(() => {
        if (active) setLoadedDay({ date, overrides: null });
      });
    return () => {
      active = false;
    };
  }, [client, date, enabled, workspaceId]);

  async function open() {
    setSaving(true);
    setFailedDate(null);
    try {
      await saveAvailabilityDateOverride(client, workspaceId, {
        date,
        endLocalTime,
        kind: "modified",
        startLocalTime,
      });
      if (currentDate.current === date) {
        setLoadedDay({
          date,
          overrides: [
            {
              end_local_time: endLocalTime,
              override_kind: "modified",
              start_local_time: startLocalTime,
              work_date: date,
            },
          ],
        });
        setOpenedVersion((version) => version + 1);
      }
      onOpened();
    } catch {
      setFailedDate(date);
    } finally {
      setSaving(false);
    }
  }

  const overrides = loadedDay?.date === date ? loadedDay.overrides : null;
  return {
    changeHours: (patch: Partial<OpeningHours>) =>
      setEditedHours({ endLocalTime, startLocalTime, ...patch, date }),
    hasError: failedDate === date,
    hasValidHours: isValidAvailabilityOverrideDraft({
      date,
      endLocalTime,
      kind: "modified",
      startLocalTime,
    }),
    hours,
    isClosed:
      overrides !== null &&
      getEffectiveAvailability(date, rules, overrides).isClosed,
    isLoading: enabled && Boolean(date) && loadedDay?.date !== date,
    isSaving,
    open,
    openedVersion,
  };
}
