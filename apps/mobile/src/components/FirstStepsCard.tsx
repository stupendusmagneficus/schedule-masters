import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import type { MessageKey } from "@schedule-app/i18n";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { FirstStep, FirstStepId } from "../features/onboarding/firstSteps";
import { colors } from "../theme/tokens";
import { typography } from "../theme/typography";
import { InfoCard } from "./InfoCard";

const stepLabels: Record<FirstStepId, MessageKey> = {
  shareLink: "mobile.firstStepShareLink",
  services: "mobile.firstStepServices",
  publicPage: "mobile.firstStepPublicPage",
  notifications: "mobile.firstStepNotifications",
};

type FirstStepsCardProps = {
  readonly onDismiss: () => void;
  readonly onStepPress: (id: FirstStepId) => void;
  readonly steps: readonly FirstStep[];
  readonly t: (key: MessageKey) => string;
};

/** A short checklist on Today until the master has done the basics. */
export function FirstStepsCard({
  onDismiss,
  onStepPress,
  steps,
  t,
}: FirstStepsCardProps) {
  const doneCount = steps.filter((step) => step.done).length;
  return (
    <InfoCard style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text accessibilityRole="header" style={styles.title}>
            {t("mobile.firstStepsTitle")}
          </Text>
          <Text style={styles.progress}>
            {t("mobile.firstStepsProgress")
              .replace("{done}", String(doneCount))
              .replace("{total}", String(steps.length))}
          </Text>
        </View>
        <Pressable
          accessibilityLabel={t("mobile.firstStepsHide")}
          accessibilityRole="button"
          hitSlop={12}
          onPress={onDismiss}
        >
          <MaterialCommunityIcons
            color={colors.secondaryText}
            name="close"
            size={20}
          />
        </Pressable>
      </View>
      {steps.map((step) => (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ checked: step.done, disabled: step.done }}
          disabled={step.done}
          key={step.id}
          onPress={() => onStepPress(step.id)}
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
        >
          <MaterialCommunityIcons
            color={step.done ? colors.accent : colors.secondaryText}
            name={step.done ? "check-circle" : "circle-outline"}
            size={22}
          />
          <Text style={[styles.rowLabel, step.done && styles.rowLabelDone]}>
            {t(stepLabels[step.id])}
          </Text>
          {step.done ? null : (
            <MaterialCommunityIcons
              color={colors.secondaryText}
              name="chevron-right"
              size={20}
            />
          )}
        </Pressable>
      ))}
    </InfoCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 4 },
  header: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: 12,
    marginBottom: 4,
  },
  headerText: { flex: 1, gap: 2 },
  progress: { ...typography.caption, color: colors.secondaryText },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    minHeight: 44,
  },
  rowLabel: { ...typography.body, color: colors.primaryText, flex: 1 },
  rowLabelDone: {
    color: colors.secondaryText,
    textDecorationLine: "line-through",
  },
  rowPressed: { opacity: 0.6 },
  title: { ...typography.section, color: colors.primaryText },
});
