import {
  formatCurrency,
  formatDuration,
  type MessageKey,
  type SupportedLocale,
} from "@schedule-app/i18n";
import { StyleSheet, Text, View } from "react-native";
import type { AppointmentServiceLine } from "../features/appointments/editAppointmentServices";
import { getLineDiscountPercent } from "../features/appointments/linePrice";
import {
  canLineTakeNoTime,
  replaceDurationAt,
} from "../features/appointments/visitDurations";
import { colors } from "../theme/tokens";
import { typography } from "../theme/typography";
import { DiscountBadge } from "./DiscountBadge";
import { DurationValueButton } from "./DurationValueButton";

type AppointmentServiceLinesProps = {
  readonly currency: string;
  readonly label: string;
  readonly lines: readonly AppointmentServiceLine[];
  readonly locale: SupportedLocale;
  readonly durationsDisabled?: boolean;
  /** Makes each duration editable; minutes come back in line order. */
  readonly onChangeDurations?: (durations: number[]) => void;
  readonly t: (key: MessageKey) => string;
};

/** The services of a visit with their prices and discounts. */
export function AppointmentServiceLines({
  currency,
  label,
  lines,
  locale,
  durationsDisabled,
  onChangeDurations,
  t,
}: AppointmentServiceLinesProps) {
  const durations = lines.map((line) => line.durationMinutes);
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      {lines.map((line, index) => {
        const percent = getLineDiscountPercent({
          listPrice: line.listPriceAmount ?? line.priceAmount,
          price: line.priceAmount,
        });
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: a service can repeat, its position is the line identity.
          <View key={index} style={styles.line}>
            <View style={styles.nameRow}>
              <Text style={styles.name}>{line.serviceName}</Text>
              {onChangeDurations ? (
                <DurationValueButton
                  allowZero={canLineTakeNoTime(durations, index)}
                  disabled={durationsDisabled}
                  locale={locale}
                  minutes={line.durationMinutes}
                  onChange={(minutes) =>
                    onChangeDurations(
                      replaceDurationAt(durations, index, minutes),
                    )
                  }
                  serviceName={line.serviceName}
                  t={t}
                />
              ) : (
                <Text style={styles.name}>
                  {formatDuration(line.durationMinutes, locale)}
                </Text>
              )}
            </View>
            <View style={styles.priceRow}>
              {percent > 0 ? (
                <DiscountBadge locale={locale} percent={percent} />
              ) : null}
              <Text style={styles.price}>
                {formatCurrency(line.priceAmount, locale, currency)}
              </Text>
              {percent > 0 && line.listPriceAmount !== null ? (
                <Text style={styles.original}>
                  {formatCurrency(line.listPriceAmount, locale, currency)}
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderTopColor: colors.borderSubtle,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
    paddingVertical: 10,
  },
  label: { ...typography.caption, color: colors.secondaryText },
  line: { gap: 4 },
  name: { ...typography.body, color: colors.primaryText, flexShrink: 1 },
  nameRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
  },
  original: {
    ...typography.caption,
    color: colors.secondaryText,
    textDecorationLine: "line-through",
  },
  price: { ...typography.body, color: colors.primaryText },
  priceRow: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
});
