import type { MessageKey } from "@schedule-app/i18n";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import {
  customerNoteMaxLength,
  toCustomerNote,
} from "../features/customers/customerNote";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import { ActionButton } from "./ActionButton";
import { FullscreenModal } from "./FullscreenModal";

type CustomerNoteModalProps = {
  readonly note: string;
  readonly onClose: () => void;
  /** Resolves when saved; rejects to show the save error. */
  readonly onSave: (note: string) => Promise<void>;
  readonly t: (key: MessageKey) => string;
  readonly visible: boolean;
};

/** Edits what the master wants to remember about a client. */
export function CustomerNoteModal({
  note,
  onClose,
  onSave,
  t,
  visible,
}: CustomerNoteModalProps) {
  const [draft, setDraft] = useState(note);
  const [saveFailed, setSaveFailed] = useState(false);
  const [isSaving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDraft(note);
    setSaveFailed(false);
  }, [note, visible]);

  async function save() {
    setSaving(true);
    setSaveFailed(false);
    try {
      await onSave(draft);
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <FullscreenModal
      closeDisabled={isSaving}
      closeLabel={t("common.close")}
      footer={
        <View style={styles.footer}>
          {saveFailed ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {t("mobile.visitNoteSaveFailed")}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <ActionButton
              disabled={isSaving}
              label={t("common.cancel")}
              onPress={onClose}
              style={styles.action}
              variant="neutral"
            />
            <ActionButton
              disabled={
                isSaving || toCustomerNote(draft) === toCustomerNote(note)
              }
              label={t("common.save")}
              loading={isSaving}
              onPress={() => void save()}
              style={styles.action}
              variant="primary"
            />
          </View>
        </View>
      }
      onClose={onClose}
      title={t("mobile.customerNote")}
      visible={visible}
    >
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.form}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      >
        <TextInput
          accessibilityLabel={t("mobile.customerNote")}
          autoFocus
          editable={!isSaving}
          maxLength={customerNoteMaxLength}
          multiline
          onChangeText={(text) => {
            setDraft(text);
            setSaveFailed(false);
          }}
          placeholder={t("mobile.customerNotePlaceholder")}
          placeholderTextColor={colors.secondaryText}
          style={styles.input}
          textAlignVertical="top"
          value={draft}
        />
        <Text style={styles.hint}>{t("mobile.customerNoteHint")}</Text>
      </ScrollView>
    </FullscreenModal>
  );
}

const styles = StyleSheet.create({
  action: { flex: 1 },
  actions: { flexDirection: "row", gap: 12 },
  error: { ...typography.caption, color: colors.danger },
  footer: { gap: 12 },
  form: { gap: 8, padding: 16, paddingBottom: 40 },
  hint: { ...typography.caption, color: colors.secondaryText },
  input: {
    ...typography.input,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.surface,
    borderWidth: StyleSheet.hairlineWidth,
    color: colors.primaryText,
    minHeight: 160,
    padding: 16,
  },
});
