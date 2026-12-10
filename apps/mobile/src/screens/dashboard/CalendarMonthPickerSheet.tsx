import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SheetModal } from "../../components/SheetModal";
import { colors, radii } from "../../theme/tokens";
import { typography } from "../../theme/typography";

type CalendarMonthPickerSheetProps = {
  readonly children: ReactNode;
  readonly closeLabel: string;
  readonly onClose: () => void;
  readonly title: string;
  readonly visible: boolean;
};

export function CalendarMonthPickerSheet({
  children,
  closeLabel,
  onClose,
  title,
  visible,
}: CalendarMonthPickerSheetProps) {
  return (
    <SheetModal
      frameStyle={styles.frame}
      onClose={onClose}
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
      <View style={styles.content} testID="calendar-month-sheet">
        {children}
      </View>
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
  content: { flex: 1, minHeight: 0, paddingHorizontal: 16 },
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
  frame: { height: "92%", maxHeight: "92%" },
  pressed: { opacity: 0.7 },
  sheet: {
    alignSelf: "center",
    backgroundColor: colors.canvas,
    borderTopLeftRadius: radii.surface,
    borderTopRightRadius: radii.surface,
    flex: 1,
    maxWidth: 720,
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
