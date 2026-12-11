import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import { SheetCloseButton } from "./SheetCloseButton";
import { SheetDragArea, SheetModal } from "./SheetModal";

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
      {children}
    </SheetModal>
  );
}

const styles = StyleSheet.create({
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
