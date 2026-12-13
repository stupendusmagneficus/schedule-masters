import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import { Children, type ComponentProps, Fragment, type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";

import { colors } from "../theme/tokens";
import { typography } from "../theme/typography";
import { InfoCard } from "./InfoCard";

type SettingsGroupProps = {
  readonly children: ReactNode;
  readonly footer?: string;
  readonly title?: string;
};

/**
 * A titled group of full-width rows, like a section in iOS Settings. Rows are
 * separated by hairlines; the whole row is the tap target.
 */
export function SettingsGroup({ children, footer, title }: SettingsGroupProps) {
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <View style={styles.group}>
      {title ? (
        <Text accessibilityRole="header" style={styles.groupTitle}>
          {title}
        </Text>
      ) : null}
      <InfoCard style={styles.card}>
        {rows.map((row, index) => (
          // Children.toArray gives every row a stable key.
          <Fragment key={(row as { key?: string }).key ?? index}>
            {index > 0 ? <View style={styles.separator} /> : null}
            {row}
          </Fragment>
        ))}
      </InfoCard>
      {footer ? <Text style={styles.footer}>{footer}</Text> : null}
    </View>
  );
}

type SettingsRowProps = {
  readonly accessibilityLabel?: string;
  readonly icon?: ComponentProps<typeof MaterialCommunityIcons>["name"];
  readonly label: string;
  readonly loading?: boolean;
  readonly onPress?: () => void;
  readonly tone?: "default" | "danger";
  readonly value?: string;
  readonly valueTone?: "default" | "accent";
};

export function SettingsRow({
  accessibilityLabel,
  icon,
  label,
  loading = false,
  onPress,
  tone = "default",
  value,
  valueTone = "default",
}: SettingsRowProps) {
  const danger = tone === "danger";
  return (
    <Pressable
      accessibilityLabel={
        accessibilityLabel ?? (value ? `${label}: ${value}` : label)
      }
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled: !onPress || loading }}
      disabled={!onPress || loading}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {icon ? (
        <MaterialCommunityIcons
          color={danger ? colors.danger : colors.accent}
          name={icon}
          size={22}
        />
      ) : null}
      <Text
        numberOfLines={2}
        style={[styles.label, danger && styles.labelDanger]}
      >
        {label}
      </Text>
      {value ? (
        <Text
          numberOfLines={1}
          style={[styles.value, valueTone === "accent" && styles.valueAccent]}
        >
          {value}
        </Text>
      ) : null}
      {loading ? (
        <ActivityIndicator color={colors.secondaryText} />
      ) : onPress && !danger ? (
        <MaterialCommunityIcons
          color={colors.secondaryText}
          name="chevron-right"
          size={22}
        />
      ) : null}
    </Pressable>
  );
}

type SettingsToggleRowProps = {
  readonly description?: string;
  readonly disabled?: boolean;
  readonly icon?: ComponentProps<typeof MaterialCommunityIcons>["name"];
  readonly label: string;
  readonly onValueChange: (value: boolean) => void;
  readonly value: boolean;
};

/** A settings row with an iOS switch; the label and optional caption stack. */
export function SettingsToggleRow({
  description,
  disabled = false,
  icon,
  label,
  onValueChange,
  value,
}: SettingsToggleRowProps) {
  return (
    <View style={styles.row}>
      {icon ? (
        <MaterialCommunityIcons color={colors.accent} name={icon} size={22} />
      ) : null}
      <View style={styles.toggleText}>
        <Text numberOfLines={2} style={styles.label}>
          {label}
        </Text>
        {description ? (
          <Text style={styles.description}>{description}</Text>
        ) : null}
      </View>
      <Switch
        accessibilityLabel={label}
        disabled={disabled}
        onValueChange={onValueChange}
        trackColor={{ false: colors.border, true: colors.accent }}
        value={value}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  description: { ...typography.caption, color: colors.secondaryText },
  toggleText: { flex: 1, gap: 2 },
  card: { padding: 0 },
  footer: {
    ...typography.caption,
    color: colors.secondaryText,
    paddingHorizontal: 16,
  },
  group: { gap: 8 },
  groupTitle: {
    ...typography.label,
    color: colors.secondaryText,
    fontWeight: "700",
    paddingHorizontal: 16,
  },
  label: {
    ...typography.body,
    color: colors.primaryText,
    flex: 1,
  },
  labelDanger: { color: colors.danger, fontWeight: "600" },
  pressed: { opacity: 0.7 },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  separator: {
    backgroundColor: colors.borderSubtle,
    height: StyleSheet.hairlineWidth,
    marginLeft: 16,
  },
  value: {
    ...typography.body,
    color: colors.secondaryText,
    flexShrink: 1,
    maxWidth: "50%",
    textAlign: "right",
  },
  valueAccent: { color: colors.accent, fontWeight: "600" },
});
