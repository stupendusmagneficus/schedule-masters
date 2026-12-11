import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import { Pressable, StyleSheet } from "react-native";

import { colors, radii } from "../theme/tokens";
import { useSheetRequestClose } from "./SheetModal";

type SheetCloseButtonProps = {
  readonly closeLabel: string;
  readonly onClose: () => void;
};

/** Header × of a bottom sheet; slides the sheet away before closing it. */
export function SheetCloseButton({
  closeLabel,
  onClose,
}: SheetCloseButtonProps) {
  const requestClose = useSheetRequestClose(onClose);
  return (
    <Pressable
      accessibilityLabel={closeLabel}
      accessibilityRole="button"
      hitSlop={4}
      onPress={requestClose}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <MaterialCommunityIcons
        color={colors.primaryText}
        name="close"
        size={26}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    borderRadius: radii.control,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  pressed: { opacity: 0.7 },
});
