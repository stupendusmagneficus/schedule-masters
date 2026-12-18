import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, radii, shadows } from "../theme/tokens";
import { typography } from "../theme/typography";
import { ActionButton } from "./ActionButton";
import {
  BOTTOM_NAVIGATION_HEIGHT,
  NAVIGATION_GAP,
} from "./FloatingBookingAction";

type MoveConfirmationBarProps = {
  readonly cancelLabel: string;
  readonly confirmLabel: string;
  readonly isSaving: boolean;
  readonly message: string;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
};

/**
 * Floats above the bottom navigation while a dropped booking waits for the
 * master: the calendar stays visible with the card at its new place.
 */
export function MoveConfirmationBar({
  cancelLabel,
  confirmLabel,
  isSaving,
  message,
  onCancel,
  onConfirm,
}: MoveConfirmationBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={[
        styles.bar,
        { bottom: insets.bottom + BOTTOM_NAVIGATION_HEIGHT + NAVIGATION_GAP },
      ]}
    >
      <Text style={styles.message}>{message}</Text>
      <View style={styles.actions}>
        <ActionButton
          disabled={isSaving}
          label={cancelLabel}
          onPress={onCancel}
          style={styles.action}
          variant="neutral"
        />
        <ActionButton
          disabled={isSaving}
          label={confirmLabel}
          loading={isSaving}
          onPress={onConfirm}
          style={styles.action}
          variant="primary"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  action: { flex: 1 },
  actions: { flexDirection: "row", gap: 10 },
  bar: {
    backgroundColor: colors.surface,
    borderRadius: radii.surface,
    gap: 12,
    left: 16,
    padding: 16,
    position: "absolute",
    right: 16,
    ...shadows.floating,
  },
  message: { ...typography.body, color: colors.primaryText },
});
