import {
  formatDuration,
  type MessageKey,
  type SupportedLocale,
} from "@schedule-app/i18n";
import { StyleSheet, Text, View } from "react-native";

import {
  canLineTakeNoTime,
  getVisitDuration,
  replaceDurationAt,
} from "../features/appointments/visitDurations";
import { colors } from "../theme/tokens";
import { typography } from "../theme/typography";
import { DurationValueButton } from "./DurationValueButton";

type VisitDurationFieldsProps = {
  readonly disabled?: boolean;
  /** Minutes per service, in the order of `serviceNames`. */
  readonly durations: readonly number[];
  readonly locale: SupportedLocale;
  readonly onChange: (durations: number[]) => void;
  readonly serviceNames: readonly string[];
  readonly t: (key: MessageKey) => string;
};

/** How long each service of one booking takes, with the total. */
export function VisitDurationFields({
  disabled,
  durations,
  locale,
  onChange,
  serviceNames,
  t,
}: VisitDurationFieldsProps) {
  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Text style={styles.title}>{t("mobile.visitDuration")}</Text>
        {durations.length > 1 ? (
          <Text style={styles.total}>
            {formatDuration(getVisitDuration(durations), locale)}
          </Text>
        ) : null}
      </View>
      {durations.map((minutes, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a service can repeat, its position is the line identity.
        <View key={index} style={styles.row}>
          <Text style={styles.name}>{serviceNames[index]}</Text>
          <DurationValueButton
            allowZero={canLineTakeNoTime(durations, index)}
            disabled={disabled}
            locale={locale}
            minutes={minutes}
            onChange={(next) =>
              onChange(replaceDurationAt(durations, index, next))
            }
            serviceName={serviceNames[index] ?? ""}
            t={t}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 4 },
  name: { ...typography.body, color: colors.primaryText, flex: 1 },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
    minHeight: 32,
  },
  title: {
    ...typography.label,
    color: colors.primaryText,
    fontWeight: "700",
  },
  total: { ...typography.caption, color: colors.secondaryText },
});
