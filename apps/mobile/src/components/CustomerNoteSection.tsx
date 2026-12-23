import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import type { MessageKey } from "@schedule-app/i18n";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors } from "../theme/tokens";
import { typography } from "../theme/typography";
import { CustomerNoteModal } from "./CustomerNoteModal";

type CustomerNoteSectionProps = {
  readonly note: string | null;
  /** Resolves when saved; rejects to show the save error. */
  readonly onSave: (note: string) => Promise<void>;
  readonly t: (key: MessageKey) => string;
};

/** Client card block: the master's note with an add or edit action. */
export function CustomerNoteSection({
  note,
  onSave,
  t,
}: CustomerNoteSectionProps) {
  const [isEditing, setEditing] = useState(false);
  const actionLabel = t(
    note ? "mobile.customerEditAction" : "mobile.customerNoteAdd",
  );

  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <Text style={styles.title}>{t("mobile.customerNote")}</Text>
        <Pressable
          accessibilityLabel={`${actionLabel}: ${t("mobile.customerNote")}`}
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => setEditing(true)}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <MaterialCommunityIcons
            color={colors.accent}
            name={note ? "pencil-outline" : "plus"}
            size={18}
          />
          <Text style={styles.actionText}>{actionLabel}</Text>
        </Pressable>
      </View>
      <Text style={note ? styles.note : styles.empty}>
        {note ?? t("mobile.customerNotePlaceholder")}
      </Text>
      <CustomerNoteModal
        note={note ?? ""}
        onClose={() => setEditing(false)}
        onSave={async (text) => {
          await onSave(text);
          setEditing(false);
        }}
        t={t}
        visible={isEditing}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  action: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
    minHeight: 44,
  },
  actionText: { ...typography.label, color: colors.accent },
  empty: { ...typography.body, color: colors.secondaryText },
  heading: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  note: { ...typography.body, color: colors.primaryText },
  pressed: { opacity: 0.6 },
  section: { gap: 4 },
  title: { ...typography.section, color: colors.primaryText },
});
