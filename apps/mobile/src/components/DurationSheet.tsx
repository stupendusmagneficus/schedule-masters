import DateTimePicker from "@react-native-community/datetimepicker";
import {
  formatDuration,
  getIntlLocale,
  type MessageKey,
  type SupportedLocale,
} from "@schedule-app/i18n";
import { useState } from "react";
import { Platform, StyleSheet, Text, TextInput, View } from "react-native";

import {
  durationFromPickerDate,
  durationToPickerDate,
  parseDurationMinutes,
} from "../features/services/durationPicker";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import { ActionButton } from "./ActionButton";
import { BottomSheet } from "./BottomSheet";

type DurationSheetProps = {
  /** Offers "0 min": the iOS wheel itself cannot stop at zero. */
  readonly allowZero?: boolean;
  readonly locale: SupportedLocale;
  readonly onChange: (minutes: number) => void;
  readonly onClose: () => void;
  readonly t: (key: MessageKey) => string;
  readonly title: string;
  /** Whole minutes as text, matching the form drafts. */
  readonly value: string;
  readonly visible: boolean;
};

/** Hours-and-minutes wheel on iPhone, a minutes field elsewhere. */
export function DurationSheet({
  allowZero = false,
  locale,
  onChange,
  onClose,
  t,
  title,
  value,
  visible,
}: DurationSheetProps) {
  return (
    <BottomSheet
      closeLabel={t("common.cancel")}
      onClose={onClose}
      title={title}
      visible={visible}
    >
      <DurationSheetContent
        allowZero={allowZero}
        // The draft starts from the current value on every opening.
        key={visible ? `open:${value}` : "closed"}
        label={title}
        locale={locale}
        onSelect={(minutes) => {
          onChange(minutes);
          onClose();
        }}
        t={t}
        value={value}
      />
    </BottomSheet>
  );
}

function DurationSheetContent({
  allowZero,
  label,
  locale,
  onSelect,
  t,
  value,
}: {
  readonly allowZero: boolean;
  readonly label: string;
  readonly locale: SupportedLocale;
  readonly onSelect: (minutes: number) => void;
  readonly t: (key: MessageKey) => string;
  readonly value: string;
}) {
  const [wheelDate, setWheelDate] = useState(() => durationToPickerDate(value));
  const [text, setText] = useState(value);
  const isWheel = Platform.OS === "ios";
  const minutes = isWheel
    ? durationFromPickerDate(wheelDate)
    : parseDurationMinutes(text, allowZero);

  return (
    <View style={styles.content}>
      {isWheel ? (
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
            if (selected) setWheelDate(selected);
          }}
          value={wheelDate}
        />
      ) : (
        <View style={styles.field}>
          <TextInput
            accessibilityLabel={label}
            keyboardType="number-pad"
            onChangeText={(next) => setText(next.replace(/\D/g, ""))}
            placeholderTextColor={colors.secondaryText}
            style={styles.input}
            value={text}
          />
          {minutes === null ? null : (
            <Text style={styles.preview}>
              {formatDuration(minutes, locale)}
            </Text>
          )}
        </View>
      )}
      <ActionButton
        disabled={minutes === null}
        label={t("common.done")}
        onPress={() => {
          if (minutes !== null) onSelect(minutes);
        }}
        variant="primary"
      />
      {allowZero ? (
        <ActionButton
          label={t("mobile.durationNoTime")}
          onPress={() => onSelect(0)}
          variant="quiet"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 8, padding: 16, paddingBottom: 24 },
  field: { gap: 8, paddingBottom: 8 },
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
  preview: { ...typography.caption, color: colors.secondaryText },
  wheel: { alignSelf: "center" },
});
