import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import type { MessageKey } from "@schedule-app/i18n";
import { StyleSheet, Text, View } from "react-native";

import type { AppointmentVisualState } from "../../features/calendar/appointmentVisualState";
import { useWorkspaceLocations } from "../../features/locations/WorkspaceLocationsContext";
import { getLocationCode } from "../../features/locations/workspaceLocations";
import { colors } from "../../theme/tokens";
import { typography } from "../../theme/typography";
import {
  appointmentCardStyles,
  getPlaceBarStyle,
} from "./appointmentVisualStyles";

export function CalendarEventLegend({
  t,
}: {
  readonly t: (key: MessageKey) => string;
}) {
  const { locations } = useWorkspaceLocations();
  return (
    <View accessibilityRole="summary" style={styles.root}>
      {/* Top bar: the place (green when none); globe: booked online. */}
      <View style={styles.row}>
        {locations.map((location) => (
          <View key={location.id} style={styles.item}>
            <View
              style={[styles.sourceSwatch, getPlaceBarStyle(location.color)]}
            />
            <Text style={styles.label}>
              {getLocationCode(location.name)} · {location.name}
            </Text>
          </View>
        ))}
        <View style={styles.item}>
          <MaterialCommunityIcons
            color={colors.scheduleOnline}
            name="web"
            size={14}
          />
          <Text style={styles.label}>{t("mobile.calendarOnlineBooking")}</Text>
        </View>
      </View>
      {/* Fill: where the visit stands. */}
      <View style={styles.row}>
        <LegendItem label={t("mobile.confirmed")} state="upcoming" />
        <LegendItem label={t("mobile.pending")} state="pending" />
        <LegendItem label={t("mobile.calendarStateNow")} state="inProgress" />
        <LegendItem
          label={t("mobile.calendarStateUnclosed")}
          state="unclosed"
        />
        <LegendItem label={t("mobile.statusCompleted")} state="completed" />
        <LegendItem label={t("mobile.statusNoShow")} state="noShow" />
        <View style={styles.item}>
          <View style={[styles.swatch, styles.breakSwatch]} />
          <Text style={styles.label}>{t("mobile.calendarBreak")}</Text>
        </View>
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
  root: { gap: 8, marginTop: 12 },
  row: {
    columnGap: 12,
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 6,
  },
  breakSwatch: {
    backgroundColor: colors.dangerSoft,
    borderTopColor: colors.danger,
    borderTopWidth: 3,
  },
  // The thick top bar of a calendar card, on a neutral card.
  sourceSwatch: {
    backgroundColor: colors.subtleSurface,
    borderRadius: 2,
    borderTopWidth: 4,
    height: 12,
    width: 14,
  },
  // A tiny calendar card in its fill.
  swatch: { borderRadius: 2, height: 12, width: 14 },
});
