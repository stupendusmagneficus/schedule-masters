import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import type { MessageKey } from "@schedule-app/i18n";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors } from "../../theme/tokens";
import { typography } from "../../theme/typography";
import { CancelledAppointmentsRow } from "./CancelledAppointmentsRow";

export type MonthDayCardBooking = {
  readonly id: string;
  readonly subtitle: string;
  readonly time: string;
  readonly title: string;
};

type MonthDayCardProps = {
  readonly bookings: readonly MonthDayCardBooking[];
  readonly cancelledCount?: number;
  readonly hoursLabel: string;
  readonly onOpenCancelled?: () => void;
  readonly onOpenDay: () => void;
  readonly t: (key: MessageKey) => string;
  readonly title: string;
};

const visibleBookings = 3;

/** Selected day under the month grid: hours, bookings, and a way into Day. */
export function MonthDayCard({
  bookings,
  cancelledCount = 0,
  hoursLabel,
  onOpenCancelled,
  onOpenDay,
  t,
  title,
}: MonthDayCardProps) {
  const hidden = bookings.length - visibleBookings;
  const summary = [
    bookings.length
      ? t("mobile.calendarDayBookingsCount").replace(
          "{count}",
          String(bookings.length),
        )
      : t("mobile.monthNoBookings"),
    hoursLabel,
  ].join(" · ");

  return (
    <View style={styles.card} testID="calendar-month-day-card">
      <View style={styles.header}>
        <View style={styles.heading}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.summary}>{summary}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          hitSlop={6}
          onPress={onOpenDay}
          style={({ pressed }) => [styles.open, pressed && styles.pressed]}
        >
          <Text style={styles.openLabel}>{t("mobile.calendarOpenDay")}</Text>
          <MaterialCommunityIcons
            color={colors.accent}
            name="chevron-right"
            size={18}
          />
        </Pressable>
      </View>
      {bookings.slice(0, visibleBookings).map((booking) => (
        <View key={booking.id} style={styles.booking}>
          <Text style={styles.time}>{booking.time}</Text>
          <Text numberOfLines={1} style={styles.bookingTitle}>
            {booking.title}
          </Text>
          <Text numberOfLines={1} style={styles.bookingSubtitle}>
            {booking.subtitle}
          </Text>
        </View>
      ))}
      {hidden > 0 ? (
        <Text style={styles.summary}>
          {t("mobile.calendarMoreBookings").replace("{count}", String(hidden))}
        </Text>
      ) : null}
      {onOpenCancelled ? (
        <CancelledAppointmentsRow
          count={cancelledCount}
          onPress={onOpenCancelled}
          t={t}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  booking: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    minHeight: 24,
  },
  bookingSubtitle: {
    ...typography.body,
    color: colors.secondaryText,
    flexShrink: 1,
  },
  bookingTitle: {
    ...typography.body,
    color: colors.primaryText,
    flexShrink: 1,
  },
  // Frameless like the rest of the calendar: a divider, not a card.
  card: {
    borderTopColor: colors.divider,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
    paddingTop: 12,
  },
  header: { alignItems: "flex-start", flexDirection: "row", gap: 8 },
  heading: { flex: 1, gap: 2 },
  open: {
    alignItems: "center",
    flexDirection: "row",
    minHeight: 32,
    paddingLeft: 8,
  },
  openLabel: { color: colors.accent, fontSize: 14, fontWeight: "700" },
  pressed: { opacity: 0.7 },
  summary: { ...typography.caption, color: colors.secondaryText },
  time: {
    ...typography.body,
    color: colors.primaryText,
    fontWeight: "700",
    width: 48,
  },
  title: {
    ...typography.label,
    color: colors.primaryText,
    fontWeight: "700",
  },
});
