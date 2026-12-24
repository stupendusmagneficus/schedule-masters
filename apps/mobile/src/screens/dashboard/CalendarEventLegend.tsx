import type { MessageKey } from "@schedule-app/i18n";
import { StyleSheet, Text, View } from "react-native";

import {
  type AppointmentVisualState,
  isClosedVisualState,
} from "../../features/calendar/appointmentVisualState";
import { useWorkspaceLocations } from "../../features/locations/WorkspaceLocationsContext";
import { getLocationColorValue } from "../../theme/locationColors";
import { colors } from "../../theme/tokens";
import { typography } from "../../theme/typography";
import {
  appointmentCardStyles,
  getTopBarStyle,
} from "./appointmentVisualStyles";

export function CalendarEventLegend({
  t,
}: {
  readonly t: (key: MessageKey) => string;
}) {
  const { locations } = useWorkspaceLocations();
  return (
    <View accessibilityRole="summary" style={styles.root}>
      {/* Top bar of an open visit: who booked. */}
      <View style={styles.row}>
        <SourceItem
          label={t("mobile.calendarManualBooking")}
          source="master_created"
        />
        <SourceItem
          label={t("mobile.calendarOnlineBooking")}
          source="public_booking"
        />
      </View>
      {/* Bottom line: the place, in its colour. */}
      {locations.length > 0 ? (
        <View style={styles.row}>
          {locations.map((location) => (
            <View key={location.id} style={styles.item}>
              <View
                style={[
                  styles.placeDot,
                  { backgroundColor: getLocationColorValue(location.color) },
                ]}
              />
              <Text style={styles.label}>{location.name}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {/* Fill: where the visit stands; closed visits also get a grey bar. */}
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

function SourceItem({
  label,
  source,
}: {
  readonly label: string;
  readonly source: "master_created" | "public_booking";
}) {
  return (
    <View style={styles.item}>
      <View style={[styles.sourceSwatch, getTopBarStyle(source)]} />
      <Text style={styles.label}>{label}</Text>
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
      <View
        style={[
          styles.swatch,
          appointmentCardStyles[state],
          isClosedVisualState(state) && [
            styles.closedSwatch,
            getTopBarStyle(null, state),
          ],
        ]}
      />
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
  closedSwatch: { borderTopWidth: 4 },
  // The thick top bar of a calendar card, on a neutral card.
  sourceSwatch: {
    backgroundColor: colors.subtleSurface,
    borderRadius: 2,
    borderTopWidth: 5,
    height: 12,
    width: 14,
  },
  placeDot: { borderRadius: 999, height: 8, width: 8 },
  // A tiny calendar card in its fill.
  swatch: { borderRadius: 2, height: 12, width: 14 },
});
