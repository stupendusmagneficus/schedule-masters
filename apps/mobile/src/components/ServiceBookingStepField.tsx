import {
  formatDuration,
  type MessageKey,
  type SupportedLocale,
} from "@schedule-app/i18n";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors } from "../theme/tokens";
import { typography } from "../theme/typography";

const stepOptions = [15, 30, 45, 60, 90, 120] as const;

type ServiceBookingStepFieldProps = {
  readonly error: boolean;
  readonly locale: SupportedLocale;
  readonly onChange: (value: string) => void;
  readonly t: (key: MessageKey) => string;
  /** Draft value in minutes; empty means the workspace step. */
  readonly value: string;
  readonly workspaceStepMinutes?: number;
};

/** Per-service online booking step: the workspace step or a fixed one. */
export function ServiceBookingStepField({
  error,
  locale,
  onChange,
  t,
  value,
  workspaceStepMinutes,
}: ServiceBookingStepFieldProps) {
  const current = value.trim();
  const options: string[] = [...stepOptions.map(String)];
  if (current && !options.includes(current)) options.push(current);
  const defaultLabel = workspaceStepMinutes
    ? t("mobile.serviceBookingStepDefault").replace(
        "{duration}",
        formatDuration(workspaceStepMinutes, locale),
      )
    : t("mobile.serviceBookingStepDefault")
        .replace("{duration}", "")
        .replace(/[\s·]+$/, "");

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{t("mobile.serviceBookingStep")}</Text>
      <View accessibilityRole="radiogroup" style={styles.chips}>
        <StepChip
          error={error}
          label={defaultLabel}
          onPress={() => onChange("")}
          selected={!current}
        />
        {options.map((option) => (
          <StepChip
            error={error}
            key={option}
            label={formatDuration(Number(option), locale)}
            onPress={() => onChange(option)}
            selected={current === option}
          />
        ))}
      </View>
      <Text style={styles.hint}>{t("mobile.serviceBookingStepHint")}</Text>
    </View>
  );
}

function StepChip({
  error,
  label,
  onPress,
  selected,
}: {
  readonly error: boolean;
  readonly label: string;
  readonly onPress: () => void;
  readonly selected: boolean;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[
        styles.chip,
        selected && styles.chipSelected,
        error && styles.chipError,
      ]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignItems: "center",
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 14,
  },
  chipError: { borderColor: colors.danger },
  chipSelected: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  chipText: { ...typography.label, color: colors.primaryText },
  chipTextSelected: { color: colors.accent, fontWeight: "700" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  field: { gap: 8 },
  hint: { ...typography.caption, color: colors.secondaryText },
  label: { ...typography.label, color: colors.primaryText },
});
