import type { MessageKey } from "@schedule-app/i18n";
import { StyleSheet, Text, View } from "react-native";

import type { AppointmentVisualState } from "../../features/calendar/appointmentVisualState";
import { colors } from "../../theme/tokens";
import { typography } from "../../theme/typography";
import { appointmentCardStyles } from "./appointmentVisualStyles";

export function CalendarEventLegend({
  t,
}: {
  readonly t: (key: MessageKey) => string;
}) {
  return (
    <View accessibilityRole="summary" style={styles.root}>
      <LegendItem label={t("mobile.calendarManualBooking")} state="upcoming" />
      <LegendItem label={t("mobile.calendarOnlineBooking")} state="online" />
      <LegendItem label={t("mobile.pending")} state="pending" />
      <LegendItem label={t("mobile.calendarStateNow")} state="inProgress" />
      <LegendItem label={t("mobile.calendarStateUnclosed")} state="unclosed" />
      <LegendItem label={t("mobile.statusCompleted")} state="completed" />
      <LegendItem label={t("mobile.statusNoShow")} state="noShow" />
      <View style={styles.item}>
        <View style={[styles.swatch, styles.breakSwatch]} />
        <Text style={styles.label}>{t("mobile.calendarBreak")}</Text>
      </View>
    </View>
  );
}

function LegendItem({
  label,
  state,
}: {
  readonly label: string;
  readonly state: AppointmentVisualState;
}) {
  return (
    <View style={styles.item}>
      <View style={[styles.swatch, appointmentCardStyles[state]]} />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  item: { alignItems: "center", flexDirection: "row", gap: 6 },
  label: { ...typography.caption, color: colors.secondaryText },
  root: {
    columnGap: 12,
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 12,
    rowGap: 6,
  },
  breakSwatch: {
    backgroundColor: colors.dangerSoft,
    borderLeftColor: colors.danger,
  },
  // A tiny calendar card: the fill and the left edge it uses in the grid.
  swatch: { borderLeftWidth: 3, borderRadius: 2, height: 12, width: 14 },
});
