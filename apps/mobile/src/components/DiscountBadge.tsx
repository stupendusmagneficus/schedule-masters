import type { SupportedLocale } from "@schedule-app/i18n";
import { StyleSheet, Text, View } from "react-native";
import { formatDiscountPercent } from "../features/appointments/bookingPrice";
import { colors } from "../theme/tokens";
import { typography } from "../theme/typography";

/** Small "−50 %" label next to a discounted price. */
export function DiscountBadge({
  locale,
  percent,
}: {
  readonly locale: SupportedLocale;
  readonly percent: number;
}) {
  return (
    <View style={styles.badge}>
      <Text style={styles.text}>{formatDiscountPercent(percent, locale)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    backgroundColor: colors.accentSoft,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  text: { ...typography.caption, color: colors.accent, fontWeight: "700" },
});
