import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, radii, shadows } from "../theme/tokens";
import {
  BOTTOM_NAVIGATION_HEIGHT,
  FLOATING_ACTION_HEIGHT,
  NAVIGATION_GAP,
} from "./FloatingBookingAction";

type MoreBelowChipProps = {
  readonly label: string;
  readonly onPress: () => void;
};

/**
 * Floating shortcut above the booking button: tells the master that more
 * bookings are below the screen and scrolls to the nearest one.
 */
export function MoreBelowChip({ label, onPress }: MoreBelowChipProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.row,
        {
          bottom:
            insets.bottom +
            BOTTOM_NAVIGATION_HEIGHT +
            NAVIGATION_GAP * 2 +
            FLOATING_ACTION_HEIGHT,
        },
      ]}
    >
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
      >
        <MaterialCommunityIcons
          color={colors.accent}
          name="arrow-down"
          size={18}
        />
        <Text style={styles.label}>{label}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.borderSubtle,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 6,
    minHeight: 40,
    paddingLeft: 10,
    paddingRight: 14,
    ...shadows.floating,
  },
  label: { color: colors.accent, fontSize: 14, fontWeight: "700" },
  pressed: { backgroundColor: colors.accentSoft },
  row: {
    alignItems: "center",
    left: 0,
    position: "absolute",
    right: 0,
  },
});
