import {
  formatCurrency,
  type MessageKey,
  type SupportedLocale,
} from "@schedule-app/i18n";
import { StyleSheet, Text, TextInput, View } from "react-native";
import {
  type BookingPriceBreakdown,
  formatDiscountPercent,
} from "../features/appointments/bookingPrice";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";

type ManualBookingPriceSummaryProps = {
  readonly breakdown: BookingPriceBreakdown;
  readonly currency: string;
  readonly discountInvalid: boolean;
  readonly discountText: string;
  readonly locale: SupportedLocale;
  readonly onChangeDiscount: (value: string) => void;
  readonly t: (key: MessageKey) => string;
};

/** Discount field plus list total, discount and final total of the booking. */
export function ManualBookingPriceSummary({
  breakdown,
  currency,
  discountInvalid,
  discountText,
  locale,
  onChangeDiscount,
  t,
}: ManualBookingPriceSummaryProps) {
  const hasDiscount = breakdown.discountPercent > 0 && !discountInvalid;
  return (
    <View style={styles.container}>
      <View style={styles.field}>
        <Text style={styles.label}>{t("mobile.manualBookingDiscount")}</Text>
        <TextInput
          accessibilityLabel={t("mobile.manualBookingDiscount")}
          keyboardType="number-pad"
          maxLength={3}
          onChangeText={onChangeDiscount}
          placeholder="0"
          placeholderTextColor={colors.secondaryText}
          style={[styles.input, discountInvalid && styles.inputError]}
          value={discountText}
        />
        {discountInvalid ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {t("mobile.manualBookingDiscountInvalid")}
          </Text>
        ) : null}
      </View>
      <View accessibilityLiveRegion="polite" style={styles.summary}>
        {hasDiscount ? (
          <>
            <SummaryRow
              label={t("mobile.manualBookingListTotal")}
              value={formatCurrency(breakdown.listTotal, locale, currency)}
            />
            <SummaryRow
              label={`${t("mobile.manualBookingDiscountAmount")} ${formatDiscountPercent(breakdown.discountPercent, locale)}`}
              value={`−${formatCurrency(breakdown.discountAmount, locale, currency)}`}
            />
          </>
        ) : null}
        <SummaryRow
          emphasized
          label={t("mobile.manualBookingFinalTotal")}
          value={formatCurrency(
            hasDiscount ? breakdown.finalTotal : breakdown.listTotal,
            locale,
            currency,
          )}
        />
      </View>
    </View>
  );
}

function SummaryRow({
  emphasized = false,
  label,
  value,
}: {
  readonly emphasized?: boolean;
  readonly label: string;
  readonly value: string;
}) {
  return (
    <View style={styles.row}>
      <Text style={emphasized ? styles.emphasizedLabel : styles.label}>
        {label}
      </Text>
      <Text style={emphasized ? styles.emphasizedValue : styles.value}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12, marginTop: 16 },
  emphasizedLabel: {
    ...typography.label,
    color: colors.primaryText,
    fontWeight: "700",
  },
  emphasizedValue: {
    ...typography.label,
    color: colors.accent,
    fontWeight: "700",
  },
  error: { ...typography.caption, color: colors.danger },
  field: { gap: 6 },
  input: {
    ...typography.input,
    borderColor: colors.border,
    borderRadius: radii.control,
    borderWidth: StyleSheet.hairlineWidth,
    color: colors.primaryText,
    height: 48,
    paddingHorizontal: 16,
    paddingVertical: 0,
    textAlignVertical: "center",
  },
  inputError: { borderColor: colors.danger, borderWidth: 1 },
  label: {
    ...typography.caption,
    color: colors.primaryText,
    fontWeight: "600",
  },
  row: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  summary: {
    borderTopColor: colors.borderSubtle,
    borderTopWidth: 1,
    gap: 6,
    paddingTop: 10,
  },
  value: { ...typography.caption, color: colors.primaryText },
});
