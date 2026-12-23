import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import {
  formatDuration,
  type MessageKey,
  type SupportedLocale,
} from "@schedule-app/i18n";
import { useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";

import { colors } from "../theme/tokens";
import { typography } from "../theme/typography";
import { DurationSheet } from "./DurationSheet";

type DurationValueButtonProps = {
  readonly allowZero?: boolean;
  readonly disabled?: boolean;
  readonly locale: SupportedLocale;
  readonly minutes: number;
  readonly onChange: (minutes: number) => void;
  /** The service this duration belongs to. */
  readonly serviceName: string;
  readonly t: (key: MessageKey) => string;
};

/**
 * How long a service takes in one booking, editable in place wherever the
 * booking's time is shown. The catalog duration stays as it is.
 */
export function DurationValueButton({
  allowZero = false,
  disabled = false,
  locale,
  minutes,
  onChange,
  serviceName,
  t,
}: DurationValueButtonProps) {
  const [isOpen, setOpen] = useState(false);
  const label = formatDuration(minutes, locale);
  return (
    <>
      <Pressable
        accessibilityHint={t("mobile.visitDurationHint")}
        accessibilityLabel={`${serviceName}, ${t("mobile.visitDuration")}: ${label}`}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        hitSlop={{ bottom: 10, left: 8, right: 8, top: 10 }}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.button,
          (pressed || disabled) && styles.dimmed,
        ]}
      >
        <Text style={styles.value}>{label}</Text>
        <MaterialCommunityIcons
          color={colors.accent}
          name="pencil-outline"
          size={14}
        />
      </Pressable>
      <DurationSheet
        allowZero={allowZero}
        locale={locale}
        onChange={(next) => {
          if (next !== minutes) onChange(next);
        }}
        onClose={() => setOpen(false)}
        t={t}
        title={serviceName}
        value={String(minutes)}
        visible={isOpen}
      />
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    alignSelf: "flex-start",
    flexDirection: "row",
    gap: 6,
  },
  dimmed: { opacity: 0.6 },
  value: { ...typography.caption, color: colors.accent, fontWeight: "700" },
});
