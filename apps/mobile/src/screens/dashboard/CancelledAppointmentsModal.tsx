import {
  formatTime,
  type MessageKey,
  type SupportedLocale,
} from "@schedule-app/i18n";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import {
  AppointmentStatusBadge,
  getAppointmentStatusLabel,
} from "../../components/AppointmentStatusBadge";
import { FullscreenModal } from "../../components/FullscreenModal";
import type { MasterAppointment } from "../../features/appointments/manualBooking";
import { colors } from "../../theme/tokens";
import { typography } from "../../theme/typography";

type CancelledAppointmentsModalProps = {
  readonly appointments: readonly MasterAppointment[];
  readonly locale: SupportedLocale;
  readonly onClose: () => void;
  readonly onDismissed?: () => void;
  readonly onSelect: (appointment: MasterAppointment) => void;
  readonly t: (key: MessageKey) => string;
  readonly timezone: string;
  readonly visible: boolean;
};

/** Cancelled and declined records of the open day; a row opens its details. */
export function CancelledAppointmentsModal({
  appointments,
  locale,
  onClose,
  onDismissed,
  onSelect,
  t,
  timezone,
  visible,
}: CancelledAppointmentsModalProps) {
  return (
    <FullscreenModal
      closeLabel={t("common.close")}
      onClose={onClose}
      onDismissed={onDismissed}
      title={t("mobile.calendarCancelledTitle")}
      visible={visible}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
      >
        {appointments.map((appointment) => {
          const time = formatTime(new Date(appointment.starts_at), locale, {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: timezone,
          });
          const statusLabel = getAppointmentStatusLabel(appointment.status, t);
          return (
            <Pressable
              accessibilityLabel={`${time}, ${appointment.customer_name}, ${appointment.service_name}, ${statusLabel}`}
              accessibilityRole="button"
              key={appointment.id}
              onPress={() => onSelect(appointment)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <Text style={styles.time}>{time}</Text>
              <View style={styles.details}>
                <Text numberOfLines={1} style={styles.title}>
                  {appointment.customer_name}
                </Text>
                <Text numberOfLines={1} style={styles.subtitle}>
                  {appointment.service_name}
                </Text>
              </View>
              <AppointmentStatusBadge
                label={statusLabel}
                status={appointment.status}
              />
            </Pressable>
          );
        })}
      </ScrollView>
    </FullscreenModal>
  );
}

const styles = StyleSheet.create({
  details: { flex: 1, gap: 2 },
  list: { padding: 16 },
  pressed: { opacity: 0.7 },
  row: {
    alignItems: "center",
    borderBottomColor: colors.divider,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 12,
    minHeight: 56,
    paddingVertical: 8,
  },
  subtitle: { ...typography.caption, color: colors.secondaryText },
  time: {
    ...typography.body,
    color: colors.primaryText,
    fontWeight: "700",
    width: 48,
  },
  title: { ...typography.body, color: colors.primaryText },
});
