import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import type { MessageKey } from "@schedule-app/i18n";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { colors } from "../theme/tokens";
import { typography } from "../theme/typography";
import { ActionButton } from "./ActionButton";
import { InfoCard } from "./InfoCard";

type VisitCompletedViewProps = {
  readonly customerName: string;
  /** For example "−100 CZK"; null without a discount. */
  readonly discount: string | null;
  readonly onBack: () => void;
  readonly onDone: () => void;
  /** For example "1 300 CZK · Card". */
  readonly received: string;
  readonly serviceName: string;
  readonly t: (key: MessageKey) => string;
};

/** Last step of closing a visit: what was saved, before going back. */
export function VisitCompletedView({
  customerName,
  discount,
  onBack,
  onDone,
  received,
  serviceName,
  t,
}: VisitCompletedViewProps) {
  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View accessibilityRole="alert" style={styles.header}>
        <MaterialCommunityIcons
          color={colors.accent}
          name="check-circle"
          size={64}
        />
        <Text style={styles.title}>{t("mobile.visitCompletedTitle")}</Text>
      </View>
      <InfoCard>
        <Text style={styles.customer}>{customerName}</Text>
        <Text style={styles.service}>{serviceName}</Text>
        <View style={styles.rows}>
          <SummaryRow
            label={t("mobile.visitCompletedReceived")}
            value={received}
          />
          {discount ? (
            <SummaryRow
              label={t("mobile.appointmentDiscount")}
              value={discount}
            />
          ) : null}
        </View>
      </InfoCard>
      <View style={styles.actions}>
        <ActionButton
          label={t("common.done")}
          onPress={onDone}
          variant="primary"
        />
        <ActionButton
          label={t("mobile.visitCompletedBack")}
          onPress={onBack}
          variant="quiet"
        />
      </View>
    </ScrollView>
  );
}

function SummaryRow({
  label,
  value,
}: {
  readonly label: string;
  readonly value: string;
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { gap: 10 },
  content: {
    flexGrow: 1,
    gap: 24,
    justifyContent: "center",
    padding: 16,
    paddingBottom: 32,
  },
  customer: { ...typography.heading, color: colors.primaryText },
  header: { alignItems: "center", gap: 12 },
  label: { ...typography.body, color: colors.secondaryText },
  row: {
    borderTopColor: colors.borderSubtle,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
    paddingVertical: 12,
  },
  rows: { marginTop: 12 },
  service: { ...typography.body, color: colors.secondaryText },
  title: {
    ...typography.heading,
    color: colors.primaryText,
    textAlign: "center",
  },
  value: {
    ...typography.body,
    color: colors.primaryText,
    flexShrink: 1,
    fontWeight: "600",
    textAlign: "right",
  },
});
