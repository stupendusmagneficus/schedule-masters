import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SheetCloseButton } from "../../components/SheetCloseButton";
import { SheetDragArea, SheetModal } from "../../components/SheetModal";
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
      <SheetDragArea>
        <View accessibilityElementsHidden style={styles.handleArea}>
          <View style={styles.handle} />
        </View>
        <View style={styles.header}>
          <View style={styles.headerSpacer} />
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            style={styles.title}
          >
            {title}
          </Text>
          <SheetCloseButton closeLabel={closeLabel} onClose={onClose} />
        </View>
      </SheetDragArea>
      <View style={styles.content} testID="calendar-month-sheet">
        {children}
      </View>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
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
