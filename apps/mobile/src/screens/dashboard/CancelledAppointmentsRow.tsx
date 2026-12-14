import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import type { MessageKey } from "@schedule-app/i18n";
import { Pressable, StyleSheet, Text } from "react-native";

import { colors } from "../../theme/tokens";
import { typography } from "../../theme/typography";

type CancelledAppointmentsRowProps = {
  readonly count: number;
  readonly onPress: () => void;
  readonly t: (key: MessageKey) => string;
};

/** Quiet entry under a day's bookings; renders nothing without records. */
export function CancelledAppointmentsRow({
  count,
  onPress,
  t,
}: CancelledAppointmentsRowProps) {
  if (count <= 0) return null;
  const label = t("mobile.calendarCancelledRow").replace(
    "{count}",
    String(count),
  );
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      testID="calendar-cancelled-row"
    >
      <Text style={styles.label}>{label}</Text>
      <MaterialCommunityIcons
        color={colors.secondaryText}
        name="chevron-right"
        size={18}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: { ...typography.caption, color: colors.secondaryText },
  pressed: { opacity: 0.7 },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: 2,
    minHeight: 44,
  },
});
