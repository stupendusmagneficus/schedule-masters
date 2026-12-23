import {
  formatCurrency,
  formatDuration,
  type SupportedLocale,
} from "@schedule-app/i18n";
import { StyleSheet, Text, View } from "react-native";
import type { AppointmentServiceLine } from "../features/appointments/editAppointmentServices";
import { getLineDiscountPercent } from "../features/appointments/linePrice";
import { colors } from "../theme/tokens";
import { typography } from "../theme/typography";
import { DiscountBadge } from "./DiscountBadge";

type AppointmentServiceLinesProps = {
  readonly currency: string;
  readonly label: string;
  readonly lines: readonly AppointmentServiceLine[];
  readonly locale: SupportedLocale;
};

/** The services of a visit with their prices and discounts. */
export function AppointmentServiceLines({
  currency,
  label,
  lines,
  locale,
}: AppointmentServiceLinesProps) {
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
            <Text style={styles.name}>
              {line.serviceName} ·{" "}
              {formatDuration(line.durationMinutes, locale)}
            </Text>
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
  name: { ...typography.body, color: colors.primaryText },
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
