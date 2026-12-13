import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import { ErrorBoundary } from "./ErrorBoundary";

type TabErrorBoundaryProps = {
  readonly children: ReactNode;
  readonly description: string;
  readonly retryLabel: string;
  readonly tab: string;
  readonly title: string;
};

/** Contains a crash to one tab's content; bottom navigation keeps working. */
export function TabErrorBoundary({
  children,
  description,
  retryLabel,
  tab,
  title,
}: TabErrorBoundaryProps) {
  return (
    <ErrorBoundary
      area={`tab:${tab}`}
      renderFallback={(retry) => (
        <View style={styles.card}>
          <Text accessibilityRole="alert" style={styles.title}>
            {title}
          </Text>
          <Text style={styles.description}>{description}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={retry}
            style={styles.retry}
          >
            <Text style={styles.retryText}>{retryLabel}</Text>
          </Pressable>
        </View>
      )}
    >
      {children}
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: "flex-start",
    backgroundColor: colors.surface,
    borderColor: colors.borderSubtle,
    borderRadius: radii.control,
    borderWidth: 1,
    gap: 8,
    margin: 16,
    padding: 16,
  },
  description: { ...typography.body, color: colors.secondaryText },
  retry: {
    alignItems: "center",
    backgroundColor: colors.action,
    borderRadius: radii.control,
    justifyContent: "center",
    marginTop: 4,
    minHeight: 44,
    paddingHorizontal: 16,
  },
  retryText: { ...typography.label, color: colors.actionText },
  title: { ...typography.heading, color: colors.primaryText },
});
