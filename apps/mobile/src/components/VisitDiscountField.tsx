import {
  formatCurrency,
  type MessageKey,
  type SupportedLocale,
} from "@schedule-app/i18n";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import {
  type DiscountUnit,
  getDiscountedPrice,
  parseVisitDiscount,
  type VisitDiscount,
} from "../features/appointments/visitDiscount";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import { ActionButton } from "./ActionButton";

export type VisitDiscountDraft = {
  readonly unit: DiscountUnit;
  readonly value: string;
};

type VisitDiscountFieldProps = {
  readonly currency: string;
  readonly disabled?: boolean;
  /** Price before any discount; an amount discount cannot exceed it. */
  readonly listPrice: number;
  readonly locale: SupportedLocale;
  /** Saves the visit discount; resolves false when it failed. */
  readonly onSave: (discount: VisitDiscount) => Promise<boolean>;
  /** The saved discount as the field shows it. */
  readonly savedDraft: VisitDiscountDraft;
  readonly t: (key: MessageKey) => string;
};

/** Discount on a whole visit, as a percent or an amount. */
export function VisitDiscountField({
  currency,
  disabled = false,
  listPrice,
  locale,
  onSave,
  savedDraft,
  t,
}: VisitDiscountFieldProps) {
  const [value, setValue] = useState(savedDraft.value);
  const [unit, setUnit] = useState(savedDraft.unit);
  const [isSaving, setSaving] = useState(false);
  const [message, setMessage] = useState<{
    readonly text: string;
    readonly isError: boolean;
  } | null>(null);
  const parsed = parseVisitDiscount(value, unit, listPrice);
  const changed =
    value.trim() !== savedDraft.value ||
    (value.trim() !== "" && unit !== savedDraft.unit);

  async function save() {
    if (!parsed.valid) {
      setMessage({ text: t("mobile.visitDiscountInvalid"), isError: true });
      return;
    }
    setSaving(true);
    const saved = await onSave(parsed.discount);
    setSaving(false);
    // "0" removes the discount: show the field as saved, without a button.
    if (saved && !parsed.discount) setValue("");
    setMessage(
      saved
        ? { text: t("mobile.visitDiscountSaved"), isError: false }
        : { text: t("mobile.visitDiscountSaveFailed"), isError: true },
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <TextInput
          accessibilityLabel={t("mobile.visitDiscount")}
          editable={!isSaving}
          keyboardType={unit === "percent" ? "number-pad" : "decimal-pad"}
          onChangeText={(next) => {
            setValue(next);
            setMessage(null);
          }}
          placeholder="0"
          placeholderTextColor={colors.secondaryText}
          style={styles.input}
          value={value}
        />
        <View accessibilityRole="radiogroup" style={styles.units}>
          {(["percent", "amount"] as const).map((option) => {
            const selected = unit === option;
            return (
              <Pressable
                accessibilityLabel={
                  option === "percent"
                    ? t("mobile.visitDiscountPercent")
                    : t("mobile.visitDiscountAmount")
                }
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                disabled={isSaving}
                key={option}
                onPress={() => {
                  setUnit(option);
                  setMessage(null);
                }}
                style={[styles.unit, selected && styles.unitSelected]}
              >
                <Text
                  style={[styles.unitText, selected && styles.unitTextSelected]}
                >
                  {option === "percent" ? "%" : currency}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      {changed ? (
        <>
          {parsed.valid ? (
            <Text accessibilityLiveRegion="polite" style={styles.total}>
              {t("mobile.lineTotal")}:{" "}
              {formatCurrency(
                getDiscountedPrice(listPrice, parsed.discount),
                locale,
                currency,
              )}
            </Text>
          ) : null}
          <ActionButton
            disabled={disabled || isSaving}
            label={t("mobile.visitDiscountApply")}
            loading={isSaving}
            onPress={() => void save()}
            size="compact"
            variant="secondary"
          />
        </>
      ) : null}
      {message ? (
        <Text
          accessibilityRole="alert"
          style={message.isError ? styles.error : styles.helper}
        >
          {message.text}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  error: { ...typography.caption, color: colors.danger },
  helper: { ...typography.caption, color: colors.secondaryText },
  input: {
    ...typography.input,
    borderColor: colors.border,
    borderRadius: radii.control,
    borderWidth: 1,
    color: colors.primaryText,
    flex: 1,
    minHeight: 52,
    minWidth: 0,
    paddingHorizontal: 16,
  },
  row: { alignItems: "center", flexDirection: "row", gap: 8 },
  total: { ...typography.label, color: colors.accent, fontWeight: "700" },
  unit: {
    alignItems: "center",
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 44,
    minWidth: 52,
    paddingHorizontal: 12,
  },
  unitSelected: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  unitText: { ...typography.label, color: colors.primaryText },
  unitTextSelected: { color: colors.accent, fontWeight: "700" },
  units: { flexDirection: "row", gap: 6 },
});
