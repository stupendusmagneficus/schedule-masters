import type { MessageKey, SupportedLocale } from "@schedule-app/i18n";
import { formatCurrency, formatDate } from "@schedule-app/i18n";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import type { AppointmentServiceLine } from "../features/appointments/editAppointmentServices";
import {
  type AppointmentPayment,
  getPaidForServices,
  type PaymentChange,
  type PaymentEet,
  type PaymentListEntry,
  type SelectablePaymentMethod,
  toPaymentListEntries,
} from "../features/finance/appointmentPayments";
import {
  createCheckoutLines,
  isVisitSettled,
  type VisitCheckout,
} from "../features/finance/checkout";
import { colors } from "../theme/tokens";
import { typography } from "../theme/typography";
import type { Service } from "../types";
import { ActionButton } from "./ActionButton";
import { InfoCard } from "./InfoCard";
import { methodLabelKeys } from "./paymentMethodLabels";
import { VisitCheckoutForm } from "./VisitCheckoutForm";

type AppointmentPaymentSectionProps = {
  readonly appointmentId: string;
  readonly currency: string;
  readonly discountPercent: number | null;
  readonly isCompleted: boolean;
  readonly loadPayments: () => Promise<AppointmentPayment[]>;
  readonly locale: SupportedLocale;
  readonly onRetryServiceLines: () => void;
  /** Saves the services and the payment; resolves null when it failed. */
  readonly onSettle: (
    checkout: VisitCheckout,
    method: SelectablePaymentMethod | null,
  ) => Promise<PaymentChange | null>;
  readonly onVoid: (paymentId: string) => Promise<PaymentChange | null>;
  readonly paidAmount: number;
  readonly price: number;
  /** Saved services of the visit; null while they load. */
  readonly serviceLines: readonly AppointmentServiceLine[] | null;
  readonly serviceLinesFailed: boolean;
  /** Catalog for a service added while paying. */
  readonly services: readonly Service[];
  readonly t: (key: MessageKey) => string;
  readonly timezone: string;
};

function eetLabel(eet: PaymentEet, t: (key: MessageKey) => string): string {
  if (eet.status === "confirmed") return t("mobile.eetPaymentConfirmed");
  if (eet.status === "rejected") {
    return t("mobile.eetPaymentRejected").replace(
      "{code}",
      eet.errorCode === null ? "" : String(eet.errorCode),
    );
  }
  return t("mobile.eetPaymentPending");
}

/**
 * Payments of a visit being closed or already completed: each accepted amount
 * with its method, so a later EET step knows which ones were paid on the spot.
 */
export function AppointmentPaymentSection({
  appointmentId,
  currency,
  discountPercent,
  isCompleted,
  loadPayments,
  locale,
  onRetryServiceLines,
  onSettle,
  onVoid,
  paidAmount,
  price,
  serviceLines,
  serviceLinesFailed,
  services,
  t,
  timezone,
}: AppointmentPaymentSectionProps) {
  const [entries, setEntries] = useState<PaymentListEntry[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // A settled visit shows only what was received; the form opens on request.
  const [isAdding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [voidFailed, setVoidFailed] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setEntries(toPaymentListEntries(await loadPayments()));
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, [loadPayments]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reload only when another appointment opens, not on every parent render.
  useEffect(() => {
    setEntries(null);
    setVoidFailed(false);
    void refresh();
  }, [appointmentId]);

  const paidForServices = getPaidForServices(paidAmount, entries ?? []);
  const tips = Math.round((paidAmount - paidForServices) * 100) / 100;
  const settled = isVisitSettled({ isCompleted, paidForServices, price });
  // Without the earlier payments their tips would count as paid services.
  const arePaymentsKnown = paidAmount === 0 || entries !== null;
  const formatMoney = (value: number) =>
    formatCurrency(value, locale, currency);

  async function submit(
    checkout: VisitCheckout,
    method: SelectablePaymentMethod | null,
  ) {
    setVoidFailed(false);
    // On success the parent shows the confirmation instead of this form.
    const change = await onSettle(checkout, method);
    if (!change) return false;
    setAdding(false);
    await refresh();
    return true;
  }

  async function cancel(paymentId: string) {
    setBusyId(paymentId);
    const change = await onVoid(paymentId);
    setVoidFailed(!change);
    if (change) {
      setAdding(false);
      await refresh();
    }
    setBusyId(null);
  }

  const received = (
    <View>
      <Text style={styles.sectionTitle}>{t("mobile.paymentReceived")}</Text>
      <Text style={styles.helper}>
        {t("mobile.paymentPaidOf")
          .replace("{paid}", formatMoney(paidForServices))
          .replace("{price}", formatMoney(price))}
      </Text>
      {tips > 0 ? (
        <Text style={styles.helper}>
          {t("mobile.tip")}: {formatMoney(tips)}
        </Text>
      ) : null}

      {entries?.length ? (
        <View style={styles.list}>
          {entries.map((entry) => (
            <View key={entry.id} style={styles.row}>
              <View style={styles.rowText}>
                <Text style={[styles.rowAmount, entry.voided && styles.voided]}>
                  {formatMoney(entry.amount)} ·{" "}
                  {t(methodLabelKeys[entry.method])}
                </Text>
                <Text style={styles.rowMeta}>
                  {formatDate(new Date(entry.paidAt), locale, {
                    day: "numeric",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                    timeZone: timezone,
                  })}
                  {entry.voided ? ` · ${t("mobile.paymentVoided")}` : ""}
                </Text>
                {entry.tipAmount > 0 ? (
                  <Text style={styles.rowMeta}>
                    {t("mobile.tip")}: {formatMoney(entry.tipAmount)}
                  </Text>
                ) : null}
                {entry.eet ? (
                  <Text
                    style={[
                      styles.rowMeta,
                      entry.eet.status === "rejected" && styles.eetError,
                    ]}
                  >
                    {eetLabel(entry.eet, t)}
                  </Text>
                ) : null}
              </View>
              {entry.voided ? null : (
                <ActionButton
                  accessibilityLabel={`${t("mobile.paymentVoid")} ${formatMoney(entry.amount)}`}
                  disabled={busyId !== null}
                  label={t("mobile.paymentVoid")}
                  loading={busyId === entry.id}
                  onPress={() => void cancel(entry.id)}
                  size="compact"
                  variant="quiet"
                />
              )}
            </View>
          ))}
        </View>
      ) : null}
      {loadFailed ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {t("mobile.paymentsLoadFailed")}
        </Text>
      ) : null}

      {voidFailed ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {t("mobile.paymentVoidFailed")}
        </Text>
      ) : null}
    </View>
  );

  return (
    <>
      {isCompleted || entries?.length || loadFailed ? (
        <InfoCard>
          {received}
          {settled && !isAdding ? (
            <ActionButton
              disabled={busyId !== null}
              label={t("mobile.paymentAddMore")}
              onPress={() => {
                setVoidFailed(false);
                setAdding(true);
              }}
              style={styles.addMore}
              variant="secondary"
            />
          ) : null}
        </InfoCard>
      ) : null}
      {settled && !isAdding ? null : (
        <InfoCard>
          {serviceLines && arePaymentsKnown ? (
            <VisitCheckoutForm
              currency={currency}
              disabled={busyId !== null}
              initialLines={createCheckoutLines(serviceLines, {
                discountPercent,
                paidForServices,
                price,
              })}
              // A cancelled payment starts the form again from the new price.
              key={`${price}:${paidForServices}`}
              locale={locale}
              onSubmit={submit}
              paidForServices={paidForServices}
              services={services}
              t={t}
            />
          ) : serviceLinesFailed || loadFailed ? (
            <View style={styles.retry}>
              <Text accessibilityRole="alert" style={styles.error}>
                {t("mobile.paymentsLoadFailed")}
              </Text>
              <ActionButton
                label={t("common.retry")}
                onPress={() => {
                  if (serviceLinesFailed) onRetryServiceLines();
                  if (loadFailed) void refresh();
                }}
                variant="secondary"
              />
            </View>
          ) : (
            <ActivityIndicator color={colors.action} />
          )}
        </InfoCard>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  addMore: { marginTop: 12 },
  eetError: { color: colors.danger },
  error: { ...typography.caption, color: colors.danger, marginTop: 12 },
  helper: { ...typography.body, color: colors.secondaryText },
  list: { gap: 8, marginTop: 12 },
  retry: { gap: 12 },
  row: { alignItems: "center", flexDirection: "row", gap: 8 },
  rowAmount: { ...typography.body, color: colors.primaryText },
  rowMeta: { ...typography.caption, color: colors.secondaryText },
  rowText: { flex: 1, gap: 2 },
  sectionTitle: {
    ...typography.section,
    color: colors.primaryText,
    marginBottom: 12,
  },
  voided: { color: colors.secondaryText, textDecorationLine: "line-through" },
});
