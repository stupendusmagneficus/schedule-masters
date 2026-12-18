import DateTimePicker from "@react-native-community/datetimepicker";
import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import {
  formatDuration,
  getIntlLocale,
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

import {
  durationFromPickerDate,
  durationToPickerDate,
} from "../features/services/durationPicker";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import { ActionButton } from "./ActionButton";
import { BottomSheet } from "./BottomSheet";

type DurationPickerFieldProps = {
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
  error = false,
  label,
  locale,
  onChange,
  t,
  value,
}: DurationPickerFieldProps) {
  const [isOpen, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => durationToPickerDate(value));
  const minutes = /^\d+$/.test(value) ? Number(value) : 0;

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
        {minutes > 0 ? (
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
          minutes > 0 ? { text: formatDuration(minutes, locale) } : undefined
        }
        onPress={() => {
          setDraft(durationToPickerDate(value));
          setOpen(true);
        }}
        style={({ pressed }) => [
          styles.input,
          styles.pressable,
          error && styles.inputError,
          pressed && styles.pressed,
        ]}
      >
        <Text style={minutes > 0 ? styles.value : styles.placeholder}>
          {minutes > 0 ? formatDuration(minutes, locale) : label}
        </Text>
        <MaterialCommunityIcons
          color={colors.secondaryText}
          name="clock-outline"
          size={20}
        />
      </Pressable>
      <BottomSheet
        closeLabel={t("common.cancel")}
        onClose={() => setOpen(false)}
        title={label}
        visible={isOpen}
      >
        <DateTimePicker
          // The app is light-only; without this a dark-mode iPhone draws white
          // digits on our light sheet.
          textColor={colors.primaryText}
          display="spinner"
          locale={getIntlLocale(locale)}
          minuteInterval={5}
          mode="countdown"
          // Fabric sizes the iOS wheel to its own width; centre it in the sheet.
          style={styles.wheel}
          onChange={(_event, selected) => {
            if (selected) setDraft(selected);
          }}
          value={draft}
        />
        <ActionButton
          label={t("common.done")}
          onPress={() => {
            onChange(String(durationFromPickerDate(draft)));
            setOpen(false);
          }}
          variant="primary"
        />
      </BottomSheet>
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
  wheel: { alignSelf: "center" },
});
