import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import type { MessageKey } from "@schedule-app/i18n";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors } from "../theme/tokens";
import { typography } from "../theme/typography";

type BookingAutoConfirmFieldProps = {
  readonly onChange: (value: boolean) => void;
  readonly t: (key: MessageKey) => string;
  readonly value: boolean;
};

/** Online bookings become confirmed at once instead of waiting for the master. */
export function BookingAutoConfirmField({
  onChange,
  t,
  value,
}: BookingAutoConfirmFieldProps) {
  return (
    <View style={styles.field}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: value }}
        onPress={() => onChange(!value)}
        style={styles.toggle}
      >
        <Text style={styles.label}>
          {t("workspace.bookingAutoConfirmLabel")}
        </Text>
        <MaterialCommunityIcons
          color={value ? colors.accent : colors.secondaryText}
          name={value ? "checkbox-marked" : "checkbox-blank-outline"}
          size={24}
        />
      </Pressable>
      <Text style={styles.help}>{t("workspace.bookingAutoConfirmHint")}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  help: { ...typography.caption, color: colors.secondaryText },
  label: { ...typography.label, color: colors.primaryText, flex: 1 },
  toggle: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    minHeight: 44,
  },
});
