import { StyleSheet, Text, View } from "react-native";

import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";

type CountBadgeProps = {
  readonly count: number;
  /** `alert` needs the master's action (booking requests); `info` does not. */
  readonly tone: "alert" | "info";
};

/**
 * DESIGN.md count badges: a non-zero count is a filled pill with a white
 * number (red when it needs action, green otherwise) so a change is noticed at
 * a glance; zero stays quiet and neutral.
 */
export function CountBadge({ count, tone }: CountBadgeProps) {
  const active = count > 0;
  return (
    <View
      style={[
        styles.badge,
        active && (tone === "alert" ? styles.alert : styles.info),
      ]}
    >
      <Text style={[styles.text, active && styles.activeText]}>{count}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  activeText: { color: colors.actionText },
  alert: { backgroundColor: colors.danger },
  badge: {
    alignItems: "center",
    backgroundColor: colors.subtleSurface,
    borderRadius: radii.pill,
    justifyContent: "center",
    minHeight: 32,
    minWidth: 32,
    paddingHorizontal: 10,
  },
  info: { backgroundColor: colors.action },
  text: {
    ...typography.label,
    color: colors.secondaryText,
    fontWeight: "700",
  },
});
