import { type RefObject, useSyncExternalStore } from "react";
import type { ScrollView } from "react-native";

import { MoreBelowChip } from "../../components/MoreBelowChip";
import type { DayMoreBelowStore } from "../../features/calendar/dayMoreBelowStore";
import type { Translate } from "./types";

type DayMoreBelowChipProps = {
  readonly pageScrollRef: RefObject<ScrollView | null>;
  readonly store: DayMoreBelowStore;
  readonly t: Translate;
  readonly visible: boolean;
};

/** Subscribes to the store itself, so the dashboard does not re-render on scroll. */
export function DayMoreBelowChip({
  pageScrollRef,
  store,
  t,
  visible,
}: DayMoreBelowChipProps) {
  const below = useSyncExternalStore(store.subscribe, store.get);
  if (!visible || !below) return null;
  return (
    <MoreBelowChip
      label={t("mobile.calendarMoreBelow").replace(
        "{count}",
        String(below.count),
      )}
      onPress={() =>
        pageScrollRef.current?.scrollTo({
          animated: true,
          y: Math.max(0, below.nextTop - 96),
        })
      }
    />
  );
}
