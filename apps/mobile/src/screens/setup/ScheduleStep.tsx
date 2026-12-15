import type { MessageKey, SupportedLocale } from "@schedule-app/i18n";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { DateTimePickerField } from "../../components/DateTimePickerField";
import type {
  OnboardingDraft,
  SetupTranslator,
} from "../../features/workspace/setupTypes";
import { colors, radii } from "../../theme/tokens";
import { typography } from "../../theme/typography";

const dayOptions: ReadonlyArray<{
  readonly key: MessageKey;
  readonly value: number;
}> = [
  { key: "workspace.dayMonday", value: 1 },
  { key: "workspace.dayTuesday", value: 2 },
  { key: "workspace.dayWednesday", value: 3 },
  { key: "workspace.dayThursday", value: 4 },
  { key: "workspace.dayFriday", value: 5 },
  { key: "workspace.daySaturday", value: 6 },
  { key: "workspace.daySunday", value: 7 },
];

type ScheduleStepProps = {
  readonly draft: OnboardingDraft;
  readonly locale: SupportedLocale;
  readonly errorKey?: MessageKey;
  readonly onChange: (patch: Partial<OnboardingDraft>) => void;
  readonly t: SetupTranslator;
};

export function ScheduleStep({
  draft,
  locale,
  errorKey,
  onChange,
  t,
}: ScheduleStepProps) {
  return (
    <View style={styles.content}>
      <Text style={styles.stepTitle}>{t("workspace.setupStepSchedule")}</Text>
      <Text style={styles.stepDescription}>
        {t("workspace.setupStepScheduleDescription")}
      </Text>
      <Text style={styles.sectionLabel}>{t("workspace.workingDaysLabel")}</Text>
      <View style={styles.dayList}>
        {dayOptions.map((day) => {
          const selected = draft.workingDays.includes(day.value);
          return (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              key={day.value}
              onPress={() => {
                const workingDays = selected
                  ? draft.workingDays.filter((value) => value !== day.value)
                  : [...draft.workingDays, day.value].sort((a, b) => a - b);
                onChange({ workingDays });
              }}
              style={[styles.dayButton, selected && styles.dayButtonSelected]}
            >
              <Text
                style={[
                  styles.dayButtonText,
                  selected && styles.dayButtonTextSelected,
                ]}
              >
                {t(day.key)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {errorKey === "workspace.workingDaysInvalid" && (
        <Text accessibilityRole="alert" style={styles.error}>
          {t(errorKey)}
        </Text>
      )}
      <View style={styles.timeRow}>
        <View style={styles.timeField}>
          <DateTimePickerField
            label={`${t("workspace.startTimeLabel")} *`}
            locale={locale}
            mode="time"
            onChange={(startTime) => onChange({ startTime })}
            placeholder="09:00"
            t={t}
            value={draft.startTime}
          />
        </View>
        <View style={styles.timeField}>
          <DateTimePickerField
            label={`${t("workspace.endTimeLabel")} *`}
            locale={locale}
            mode="time"
            onChange={(endTime) => onChange({ endTime })}
            placeholder="18:00"
            t={t}
            value={draft.endTime}
          />
        </View>
      </View>
      {errorKey === "workspace.scheduleInvalid" && (
        <Text accessibilityRole="alert" style={styles.error}>
          {t(errorKey)}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    backgroundColor: colors.surface,
    borderRadius: radii.surface,
    gap: 16,
    padding: 20,
  },
  dayButton: {
    alignItems: "center",
    flexBasis: 40,
    flexGrow: 1,
    borderColor: colors.borderSubtle,
    borderRadius: radii.control,
    borderWidth: 1,
    minWidth: 40,
    paddingHorizontal: 4,
    paddingVertical: 10,
  },
  dayButtonSelected: {
    backgroundColor: colors.selectedFill,
    borderColor: colors.selectedFill,
  },
  dayButtonText: { ...typography.label, color: colors.primaryText },
  dayButtonTextSelected: { color: colors.actionText },
  dayList: { flexDirection: "row", gap: 6 },
  timeField: { flex: 1 },
  timeRow: { flexDirection: "row", gap: 12 },
  error: { ...typography.caption, color: colors.danger },
  sectionLabel: { ...typography.label, color: colors.primaryText },
  stepDescription: { ...typography.body, color: colors.secondaryText },
  stepTitle: { ...typography.section, color: colors.primaryText },
});
