import type { MessageKey, SupportedLocale } from "@schedule-app/i18n";
import { formatTime } from "@schedule-app/i18n";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  getVisibleSlotOptions,
  type MasterSlotOption,
} from "../features/appointments/slotOptions";

import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";

type SlotGridProps = {
  readonly isLoading: boolean;
  readonly locale: SupportedLocale;
  readonly onSelect: (startsAt: string) => void;
  readonly selectedStartsAt: string;
  readonly slots: readonly MasterSlotOption[];
  readonly t: (key: MessageKey) => string;
  readonly timezone: string;
};

export function SlotGrid({
  isLoading,
  locale,
  onSelect,
  selectedStartsAt,
  slots,
  t,
  timezone,
}: SlotGridProps) {
  const [showAllTimes, setShowAllTimes] = useState(false);
  // A new date or service selection starts again from the online grid.
  useEffect(() => {
    if (slots) setShowAllTimes(false);
  }, [slots]);

  if (isLoading) {
    return <Text style={styles.helper}>{t("common.loading")}</Text>;
  }
  if (!slots.length) {
    return (
      <Text style={styles.helper}>{t("mobile.manualBookingNoSlots")}</Text>
    );
  }
  const view = getVisibleSlotOptions(slots, {
    selectedStartsAt,
    showAllTimes,
  });
  const highlightGrid = view.showsAllTimes && !view.noGridTimes;
  return (
    <View style={styles.root}>
      {view.noGridTimes ? (
        <Text style={styles.helper}>{t("mobile.slotsNoGridTimes")}</Text>
      ) : highlightGrid &&
        view.visible.some((slot) => !slot.on_booking_grid) ? (
        <Text style={styles.helper}>{t("mobile.slotsGridHint")}</Text>
      ) : null}
      <View style={styles.slots}>
        {view.visible.map((slot) => {
          const isSelected = selectedStartsAt === slot.starts_at;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              key={slot.starts_at}
              onPress={() => onSelect(slot.starts_at)}
              style={[
                styles.slot,
                highlightGrid && slot.on_booking_grid && styles.gridSlot,
                isSelected && styles.selectedSlot,
              ]}
            >
              <Text
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                numberOfLines={1}
                style={[styles.slotText, isSelected && styles.selectedSlotText]}
              >
                {formatTime(new Date(slot.starts_at), locale, {
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: timezone,
                })}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {view.canToggle ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: view.showsAllTimes }}
          hitSlop={4}
          onPress={() => setShowAllTimes((current) => !current)}
          style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
          testID="slot-grid-toggle"
        >
          <Text style={styles.toggleText}>
            {t(
              view.showsAllTimes
                ? "mobile.slotsShowGridTimes"
                : "mobile.slotsShowAllTimes",
            )}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  gridSlot: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  helper: { ...typography.caption, color: colors.secondaryText },
  pressed: { opacity: 0.7 },
  root: { gap: 8, marginTop: 8, maxWidth: 540, width: "100%" },
  selectedSlot: { backgroundColor: colors.action, borderColor: colors.action },
  selectedSlotText: { color: colors.actionText },
  slot: {
    alignItems: "center",
    borderColor: colors.border,
    borderRadius: radii.control,
    borderWidth: StyleSheet.hairlineWidth,
    flexGrow: 0,
    justifyContent: "center",
    minWidth: 0,
    minHeight: 48,
    paddingVertical: 10,
    width: "31%",
  },
  slotText: {
    ...typography.label,
    color: colors.primaryText,
    textAlign: "center",
    width: "100%",
  },
  slots: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    width: "100%",
  },
  toggle: {
    alignItems: "center",
    alignSelf: "flex-start",
    justifyContent: "center",
    minHeight: 44,
  },
  toggleText: { ...typography.label, color: colors.accent, fontWeight: "700" },
});
