import type { MessageKey } from "@schedule-app/i18n";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import {
  type CustomerEditDraft,
  type CustomerEditError,
  validateCustomerEdit,
} from "../features/customers/customerEdit";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import { ActionButton } from "./ActionButton";
import { FullscreenModal } from "./FullscreenModal";

type CustomerEditModalProps = {
  readonly customer: CustomerEditDraft;
  readonly onClose: () => void;
  /** Resolves when saved; rejects to show the save error. */
  readonly onSave: (draft: CustomerEditDraft) => Promise<void>;
  readonly t: (key: MessageKey) => string;
  readonly visible: boolean;
};

const errorKeys: Record<CustomerEditError, MessageKey> = {
  contact: "mobile.customerEditContactRequired",
  email: "mobile.customerEditEmailInvalid",
  name: "mobile.customerEditNameInvalid",
  phone: "mobile.customerEditPhoneInvalid",
};

/** Fixes a client's name, phone or email (typos, caps, a new number). */
export function CustomerEditModal({
  customer,
  onClose,
  onSave,
  t,
  visible,
}: CustomerEditModalProps) {
  const [draft, setDraft] = useState(customer);
  const [error, setError] = useState<CustomerEditError | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [isSaving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDraft(customer);
    setError(null);
    setSaveFailed(false);
  }, [customer, visible]);

  function update(patch: Partial<CustomerEditDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
    setError(null);
    setSaveFailed(false);
  }

  async function save() {
    const nextError = validateCustomerEdit(draft);
    setError(nextError);
    if (nextError) return;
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

  const message = error
    ? t(errorKeys[error])
    : saveFailed
      ? t("mobile.customerEditSaveFailed")
      : null;

  return (
    <FullscreenModal
      closeDisabled={isSaving}
      closeLabel={t("common.close")}
      footer={
        <View style={styles.footer}>
          {message ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {message}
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
              disabled={isSaving}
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
      title={t("mobile.customerEdit")}
      visible={visible}
    >
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.form}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      >
        <Field
          autoCapitalize="words"
          autoComplete="name"
          invalid={error === "name"}
          label={t("mobile.customerEditName")}
          onChangeText={(name) => update({ name })}
          value={draft.name}
        />
        <Field
          autoComplete="tel"
          invalid={error === "phone" || error === "contact"}
          keyboardType="phone-pad"
          label={t("mobile.customerEditPhone")}
          onChangeText={(phone) => update({ phone })}
          value={draft.phone}
        />
        <Field
          autoComplete="email"
          invalid={error === "email" || error === "contact"}
          keyboardType="email-address"
          label={t("mobile.customerEditEmail")}
          onChangeText={(email) => update({ email })}
          value={draft.email}
        />
        <Text style={styles.hint}>{t("mobile.customerEditHint")}</Text>
      </ScrollView>
    </FullscreenModal>
  );
}

function Field({
  autoCapitalize = "none",
  autoComplete,
  invalid,
  keyboardType,
  label,
  onChangeText,
  value,
}: {
  readonly autoCapitalize?: "none" | "words";
  readonly autoComplete: "email" | "name" | "tel";
  readonly invalid: boolean;
  readonly keyboardType?: "email-address" | "phone-pad";
  readonly label: string;
  readonly onChangeText: (value: string) => void;
  readonly value: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize={autoCapitalize}
        autoComplete={autoComplete}
        autoCorrect={false}
        keyboardType={keyboardType}
        onChangeText={onChangeText}
        style={[styles.input, invalid && styles.inputInvalid]}
        value={value}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  action: { flex: 1 },
  actions: { flexDirection: "row", gap: 12 },
  error: { ...typography.caption, color: colors.danger },
  field: { gap: 8 },
  footer: { gap: 12 },
  form: { gap: 16, padding: 16, paddingBottom: 40 },
  hint: { ...typography.caption, color: colors.secondaryText },
  input: {
    ...typography.input,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.control,
    borderWidth: StyleSheet.hairlineWidth,
    color: colors.primaryText,
    height: 48,
    paddingHorizontal: 16,
  },
  inputInvalid: { borderColor: colors.danger, borderWidth: 1 },
  label: {
    ...typography.caption,
    color: colors.primaryText,
    fontWeight: "600",
  },
});
