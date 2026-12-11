import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import { SheetModal } from "./SheetModal";

type BottomSheetProps = {
  readonly children: ReactNode;
  readonly closeLabel: string;
  readonly onClose: () => void;
  readonly onDismissed?: () => void;
  readonly title: string;
  readonly visible: boolean;
};

export function BottomSheet({
  children,
  closeLabel,
  onClose,
  onDismissed,
  title,
  visible,
}: BottomSheetProps) {
  return (
    <SheetModal
      onClose={onClose}
      onDismissed={onDismissed}
      sheetStyle={styles.sheet}
      statusBarTranslucent
      visible={visible}
    >
      <View accessibilityElementsHidden style={styles.handleArea}>
        <View style={styles.handle} />
      </View>
      <View style={styles.header}>
        <View style={styles.headerSpacer} />
        <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>
          {title}
        </Text>
        <Pressable
          accessibilityLabel={closeLabel}
          accessibilityRole="button"
          hitSlop={4}
          onPress={onClose}
          style={({ pressed }) => [
            styles.closeButton,
            pressed && styles.pressed,
          ]}
        >
          <MaterialCommunityIcons
            color={colors.primaryText}
            name="close"
            size={26}
          />
        </Pressable>
      </View>
      {children}
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  closeButton: {
    alignItems: "center",
    borderRadius: radii.control,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  handle: {
    backgroundColor: colors.border,
    borderRadius: radii.control,
    height: 4,
    width: 32,
  },
  handleArea: { alignItems: "center", height: 20, justifyContent: "center" },
  header: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderBottomColor: colors.borderSubtle,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    minHeight: 56,
    paddingHorizontal: 16,
  },
  headerSpacer: { width: 48 },
  pressed: { opacity: 0.7 },
  sheet: {
    backgroundColor: colors.canvas,
    borderTopLeftRadius: radii.surface,
    borderTopRightRadius: radii.surface,
    flexShrink: 1,
    overflow: "hidden",
    width: "100%",
  },
  title: {
    ...typography.label,
    color: colors.primaryText,
    flex: 1,
    fontWeight: "700",
    textAlign: "center",
  },
});
