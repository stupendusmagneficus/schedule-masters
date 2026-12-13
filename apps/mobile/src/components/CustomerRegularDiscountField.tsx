import type { MessageKey } from "@schedule-app/i18n";
import { useEffect, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { parseDiscountInput } from "../features/appointments/bookingPrice";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import { ActionButton } from "./ActionButton";

type CustomerRegularDiscountFieldProps = {
  readonly onSave: (percent: number | null) => Promise<void>;
  readonly t: (key: MessageKey) => string;
  readonly value: number | null;
};

/** Client card field: the discount pre-filled when this client is booked. */
export function CustomerRegularDiscountField({
  onSave,
  t,
  value,
}: CustomerRegularDiscountFieldProps) {
  const savedText = value ? String(value) : "";
  const [draft, setDraft] = useState(savedText);
  const [isSaving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const parsed = parseDiscountInput(draft);

  useEffect(() => setDraft(savedText), [savedText]);

  async function save() {
    if (!parsed.valid) return;
    setSaving(true);
    setFailed(false);
    try {
      await onSave(parsed.percent);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{t("mobile.customerRegularDiscount")}</Text>
      <View style={styles.row}>
        <TextInput
          accessibilityLabel={t("mobile.customerRegularDiscount")}
          keyboardType="number-pad"
          maxLength={3}
          onChangeText={(text) => {
            setDraft(text.replace(/\D/g, ""));
            setFailed(false);
          }}
          placeholder="0"
          placeholderTextColor={colors.secondaryText}
          style={[styles.input, !parsed.valid && styles.inputError]}
          value={draft}
        />
        <ActionButton
          disabled={isSaving || !parsed.valid || draft === savedText}
          label={t("mobile.customerRegularDiscountSave")}
          onPress={() => void save()}
          size="compact"
          variant="quiet"
        />
      </View>
      {!parsed.valid ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {t("mobile.manualBookingDiscountInvalid")}
        </Text>
      ) : null}
      {failed ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {t("mobile.customerRegularDiscountFailed")}
        </Text>
      ) : (
        <Text style={styles.helper}>
          {t("mobile.customerRegularDiscountHint")}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6, marginTop: 12 },
  error: { ...typography.caption, color: colors.danger },
  helper: { ...typography.caption, color: colors.secondaryText },
  input: {
    ...typography.input,
    borderColor: colors.border,
    borderRadius: radii.control,
    borderWidth: StyleSheet.hairlineWidth,
    color: colors.primaryText,
    flex: 1,
    height: 48,
    paddingHorizontal: 16,
    paddingVertical: 0,
  },
  inputError: { borderColor: colors.danger, borderWidth: 1 },
  label: {
    ...typography.caption,
    color: colors.primaryText,
    fontWeight: "600",
  },
  row: { alignItems: "center", flexDirection: "row", gap: 8 },
});
