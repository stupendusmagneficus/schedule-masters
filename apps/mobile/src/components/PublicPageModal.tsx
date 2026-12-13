import type { Database } from "@schedule-app/api";
import type { MessageKey } from "@schedule-app/i18n";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import {
  createPublicPageDraft,
  type PublicPageDraft,
  type PublicPageError,
  publicAddressMaxLength,
  publicTextMaxLength,
  savePublicPage,
  validatePublicPage,
} from "../features/workspace/publicPageProfile";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import type { Workspace } from "../types";
import { ActionButton } from "./ActionButton";
import { FullscreenModal } from "./FullscreenModal";

type PublicPageModalProps = {
  readonly client: SupabaseClient<Database>;
  readonly onClose: () => void;
  readonly onSaved: () => void;
  readonly t: (key: MessageKey) => string;
  readonly visible: boolean;
  readonly workspace: Workspace;
};

const errorKeys: Record<PublicPageError, MessageKey> = {
  instagram: "workspace.publicInstagramInvalid",
  tooLong: "workspace.publicPageTooLong",
};

/** Edits the optional details shown above the booking flow on the public page. */
export function PublicPageModal({
  client,
  onClose,
  onSaved,
  t,
  visible,
  workspace,
}: PublicPageModalProps) {
  const [draft, setDraft] = useState(() => createPublicPageDraft(workspace));
  const [validationError, setValidationError] =
    useState<PublicPageError | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [isSaving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDraft(createPublicPageDraft(workspace));
    setValidationError(null);
    setSaveFailed(false);
  }, [visible, workspace]);

  function change(key: keyof PublicPageDraft, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
    setValidationError(null);
    setSaveFailed(false);
  }

  async function handleSave() {
    const error = validatePublicPage(draft);
    setValidationError(error);
    setSaveFailed(false);
    if (error) return;

    setSaving(true);
    try {
      await savePublicPage(client, workspace.id, draft);
      onSaved();
      onClose();
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <FullscreenModal
      closeDisabled={isSaving}
      closeLabel={t("common.cancel")}
      closeIcon="close"
      onClose={onClose}
      title={t("workspace.publicPageGroup")}
      visible={visible}
      footer={
        <View style={styles.footer}>
          {validationError ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {t(errorKeys[validationError])}
            </Text>
          ) : null}
          {saveFailed ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {t("workspace.settingsSaveFailed")}
            </Text>
          ) : null}
          <ActionButton
            disabled={isSaving}
            label={t("workspace.settingsSave")}
            loading={isSaving}
            loadingLabel={t("workspace.settingsSaving")}
            onPress={() => void handleSave()}
            variant="primary"
          />
        </View>
      }
    >
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.content}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.description}>{t("workspace.publicPageHint")}</Text>
        <Field
          label={t("workspace.publicAbout")}
          maxLength={publicTextMaxLength}
          multiline
          onChangeText={(value) => change("about", value)}
          value={draft.about}
        />
        <Field
          label={t("workspace.publicAddress")}
          maxLength={publicAddressMaxLength}
          onChangeText={(value) => change("address", value)}
          value={draft.address}
        />
        <Field
          autoCapitalize="none"
          autoCorrect={false}
          hint={t("workspace.publicInstagramHint")}
          label={t("workspace.publicInstagram")}
          onChangeText={(value) => change("instagram", value)}
          value={draft.instagram}
        />
        <Field
          label={t("workspace.publicCancellationPolicy")}
          maxLength={publicTextMaxLength}
          multiline
          onChangeText={(value) => change("cancellationPolicy", value)}
          value={draft.cancellationPolicy}
        />
      </ScrollView>
    </FullscreenModal>
  );
}

function Field({
  autoCapitalize,
  autoCorrect,
  hint,
  label,
  maxLength,
  multiline = false,
  onChangeText,
  value,
}: {
  readonly autoCapitalize?: "none" | "sentences";
  readonly autoCorrect?: boolean;
  readonly hint?: string;
  readonly label: string;
  readonly maxLength?: number;
  readonly multiline?: boolean;
  readonly onChangeText: (value: string) => void;
  readonly value: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        maxLength={maxLength}
        multiline={multiline}
        onChangeText={onChangeText}
        style={[styles.input, multiline && styles.multiline]}
        value={value}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20, padding: 20, paddingBottom: 32 },
  description: { ...typography.body, color: colors.secondaryText },
  error: { ...typography.caption, color: colors.danger },
  field: { gap: 8 },
  footer: { gap: 8 },
  hint: { ...typography.caption, color: colors.secondaryText },
  input: {
    ...typography.input,
    borderColor: colors.border,
    borderRadius: radii.control,
    borderWidth: StyleSheet.hairlineWidth,
    color: colors.primaryText,
    height: 48,
    paddingHorizontal: 14,
    paddingVertical: 0,
    textAlignVertical: "center",
  },
  label: { ...typography.label, color: colors.primaryText },
  multiline: {
    height: undefined,
    minHeight: 96,
    paddingVertical: 12,
    textAlignVertical: "top",
  },
});
