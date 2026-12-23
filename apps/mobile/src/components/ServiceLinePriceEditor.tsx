import type { MessageKey } from "@schedule-app/i18n";
import { useEffect, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import {
  editLinePriceDraft,
  type LinePrice,
  type LinePriceDraft,
  toLinePriceDraft,
} from "../features/appointments/linePrice";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import { ActionButton } from "./ActionButton";

type ServiceLinePriceEditorProps = {
  readonly currency: string;
  readonly line: LinePrice;
  /** Called with every valid change, so the booking total follows typing. */
  readonly onChange: (line: LinePrice) => void;
  readonly onDone: () => void;
  /** True while the fields hold no valid price; nothing may be saved then. */
  readonly onInvalidChange?: (invalid: boolean) => void;
  readonly t: (key: MessageKey) => string;
};

/**
 * Price, discount and total of one service in a booking. The fields are
 * linked: a percent gives the total, a total gives the percent.
 */
export function ServiceLinePriceEditor({
  currency,
  line,
  onChange,
  onDone,
  onInvalidChange,
  t,
}: ServiceLinePriceEditorProps) {
  const [draft, setDraft] = useState(() => toLinePriceDraft(line));
  const [invalidField, setInvalidField] = useState<keyof LinePriceDraft | null>(
    null,
  );

  const isInvalid = invalidField !== null;
  useEffect(() => {
    if (!isInvalid || !onInvalidChange) return;
    onInvalidChange(true);
    return () => onInvalidChange(false);
  }, [isInvalid, onInvalidChange]);

  function edit(field: keyof LinePriceDraft, value: string) {
    const next = editLinePriceDraft(draft, field, value);
    setDraft(next.draft);
    setInvalidField(next.line ? null : field);
    if (next.line) onChange(next.line);
  }

  const renderField = (
    field: keyof LinePriceDraft,
    label: string,
    unit: string,
  ) => (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[styles.inputBox, invalidField === field && styles.inputError]}
      >
        <TextInput
          accessibilityLabel={`${label}, ${unit}`}
          keyboardType="decimal-pad"
          onChangeText={(value) => edit(field, value)}
          placeholder="0"
          placeholderTextColor={colors.secondaryText}
          selectTextOnFocus
          style={styles.input}
          value={draft[field]}
        />
        <Text style={styles.unit}>{unit}</Text>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        {renderField("price", t("mobile.linePrice"), currency)}
        {renderField("percent", t("mobile.visitDiscount"), "%")}
      </View>
      {renderField("total", t("mobile.lineTotal"), currency)}
      {invalidField ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {t("mobile.linePriceInvalid")}
        </Text>
      ) : null}
      <ActionButton
        disabled={isInvalid}
        label={t("common.done")}
        onPress={onDone}
        size="compact"
        variant="secondary"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10, paddingBottom: 12, paddingRight: 12 },
  error: { ...typography.caption, color: colors.danger },
  field: { flex: 1, gap: 4, minWidth: 0 },
  input: {
    ...typography.input,
    color: colors.primaryText,
    flex: 1,
    minWidth: 0,
    paddingVertical: 0,
  },
  inputBox: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.control,
    borderWidth: 1,
    flexDirection: "row",
    gap: 6,
    height: 48,
    paddingHorizontal: 14,
  },
  inputError: { borderColor: colors.danger },
  label: { ...typography.caption, color: colors.secondaryText },
  row: { flexDirection: "row", gap: 10 },
  unit: { ...typography.caption, color: colors.secondaryText },
});
