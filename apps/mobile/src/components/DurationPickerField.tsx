import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import {
  formatDuration,
  type MessageKey,
  type SupportedLocale,
} from "@schedule-app/i18n";
import { useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { parseDurationMinutes } from "../features/services/durationPicker";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import { DurationSheet } from "./DurationSheet";

type DurationPickerFieldProps = {
  /** A service that takes no time of its own (0 minutes). */
  readonly allowZero?: boolean;
  readonly error?: boolean;
  readonly label: string;
  readonly locale: SupportedLocale;
  readonly onChange: (minutes: string) => void;
  readonly t: (key: MessageKey) => string;
  /** Whole minutes as typed text, matching the form drafts. */
  readonly value: string;
};

/**
 * Service duration. On iPhone it opens the native hours-and-minutes wheel;
 * elsewhere (web preview, tests) it stays a minutes field.
 */
export function DurationPickerField({
  allowZero = false,
  error = false,
  label,
  locale,
  onChange,
  t,
  value,
}: DurationPickerFieldProps) {
  const [isOpen, setOpen] = useState(false);
  const minutes = parseDurationMinutes(value, allowZero);

  if (Platform.OS !== "ios") {
    return (
      <View style={styles.field}>
        <Text style={styles.label}>{label}</Text>
        <TextInput
          accessibilityLabel={label}
          keyboardType="number-pad"
          onChangeText={(text) => onChange(text.replace(/\D/g, ""))}
          placeholder={label}
          placeholderTextColor={colors.secondaryText}
          style={[styles.input, error && styles.inputError]}
          value={value}
        />
        {minutes !== null ? (
          <Text style={styles.preview}>{formatDuration(minutes, locale)}</Text>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        accessibilityValue={
          minutes !== null
            ? { text: formatDuration(minutes, locale) }
            : undefined
        }
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.input,
          styles.pressable,
          error && styles.inputError,
          pressed && styles.pressed,
        ]}
      >
        <Text style={minutes !== null ? styles.value : styles.placeholder}>
          {minutes !== null ? formatDuration(minutes, locale) : label}
        </Text>
        <MaterialCommunityIcons
          color={colors.secondaryText}
          name="clock-outline"
          size={20}
        />
      </Pressable>
      <DurationSheet
        allowZero={allowZero}
        locale={locale}
        onChange={(next) => onChange(String(next))}
        onClose={() => setOpen(false)}
        t={t}
        title={label}
        value={value}
        visible={isOpen}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  input: {
    ...typography.input,
    borderColor: colors.border,
    borderRadius: radii.control,
    borderWidth: StyleSheet.hairlineWidth,
    color: colors.primaryText,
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
  placeholder: { ...typography.body, color: colors.secondaryText },
  preview: { ...typography.caption, color: colors.secondaryText },
  pressable: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  pressed: { backgroundColor: colors.subtleSurface },
  value: { ...typography.body, color: colors.primaryText },
});
