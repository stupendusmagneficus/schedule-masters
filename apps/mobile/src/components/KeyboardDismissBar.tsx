import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import { useEffect, useState } from "react";
import {
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { colors } from "../theme/tokens";
import { typography } from "../theme/typography";

// The app's translated "Done" label; App sets it when the language changes,
// so every full-screen form shows the bar without passing a translator in.
let doneLabel = "Done";

export function setKeyboardDismissLabel(label: string) {
  doneLabel = label;
}

/** True while the software keyboard is on screen (iOS and Android). */
export function useKeyboardVisible(): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => setVisible(true),
    );
    const hide = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setVisible(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return visible;
}

/**
 * A slim bar right above the keyboard with a "Done" button. Phone and number
 * pads have no return key, so without it a master had to hunt for empty space
 * to tap before reaching Continue or Save (pilot feedback 14.12).
 */
export function KeyboardDismissBar() {
  return (
    <View style={styles.bar}>
      <Pressable
        accessibilityLabel={doneLabel}
        accessibilityRole="button"
        hitSlop={8}
        onPress={() => Keyboard.dismiss()}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        testID="keyboard-dismiss"
      >
        <MaterialCommunityIcons
          color={colors.accent}
          name="keyboard-close"
          size={20}
        />
        <Text style={styles.label}>{doneLabel}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignItems: "flex-end",
    backgroundColor: colors.surface,
    borderColor: colors.borderSubtle,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
  },
  button: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 4,
  },
  label: { ...typography.label, color: colors.accent, fontWeight: "700" },
  pressed: { opacity: 0.6 },
});
