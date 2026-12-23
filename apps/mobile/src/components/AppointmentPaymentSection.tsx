import type { MessageKey, SupportedLocale } from "@schedule-app/i18n";
import { formatCurrency, formatDate } from "@schedule-app/i18n";
import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import {
  getVisitDiscountDraft,
  type VisitDiscount,
} from "../features/appointments/visitDiscount";
import {
  type AppointmentPayment,
  type PaymentChange,
  type PaymentEet,
  type PaymentListEntry,
  type PaymentMethod,
  type SelectablePaymentMethod,
  selectablePaymentMethods,
  toPaymentListEntries,
} from "../features/finance/appointmentPayments";
import {
  createSettlementDraft,
  type DiscountDraft,
  getSettlementView,
  isVisitSettled,
  type SettlementDraft,
} from "../features/finance/settlement";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import { ActionButton } from "./ActionButton";
import { InfoCard } from "./InfoCard";

export const methodLabelKeys: Record<PaymentMethod, MessageKey> = {
  cash: "mobile.paymentMethodCash",
  card: "mobile.paymentMethodCard",
  qr: "mobile.paymentMethodQr",
  transfer: "mobile.paymentMethodTransfer",
  unspecified: "mobile.paymentMethodUnspecified",
};

export type VisitSettlement = {
  readonly amount: number;
  readonly discount: VisitDiscount;
  /** Null when nothing is paid. */
  readonly method: SelectablePaymentMethod | null;
};

type AppointmentPaymentSectionProps = {
  readonly appointmentId: string;
  readonly currency: string;
  /** The saved discount as the field shows it. */
  readonly discountDraft: DiscountDraft;
  /** Price before any discount; an amount discount cannot exceed it. */
  readonly listPrice: number;
  readonly locale: SupportedLocale;
  readonly paidAmount: number;
  readonly price: number;
  readonly timezone: string;
  readonly t: (key: MessageKey) => string;
  readonly loadPayments: () => Promise<AppointmentPayment[]>;
  /** Saves the discount and the payment; resolves null when it failed. */
  readonly onSettle: (
    settlement: VisitSettlement,
  ) => Promise<PaymentChange | null>;
  readonly onVoid: (paymentId: string) => Promise<PaymentChange | null>;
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
 * Payments of a visit being closed or already completed: each accepted amount with its method, so a
 * later EET step knows which ones were paid on the spot.
 */
export function AppointmentPaymentSection({
  appointmentId,
  currency,
  discountDraft,
  listPrice,
  locale,
  paidAmount,
  price,
  timezone,
  t,
  loadPayments,
  onSettle,
  onVoid,
}: AppointmentPaymentSectionProps) {
  const [entries, setEntries] = useState<PaymentListEntry[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const visit = { listPrice, paidAmount };
  const [draft, setDraft] = useState(() =>
    createSettlementDraft(discountDraft, paidAmount),
  );
  const view = getSettlementView(draft, visit);
  const settled = isVisitSettled({ listPrice, paidAmount, price });
  // A settled visit shows only what was received; the form opens on request.
  const [isAdding, setAdding] = useState(false);
  const [method, setMethod] = useState<SelectablePaymentMethod | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    readonly text: string;
    readonly isError: boolean;
  } | null>(null);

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
    setEntries([]);
    setMethod(null);
    setMessage(null);
    void refresh();
  }, [appointmentId]);

  const isFree = view.error === null && view.settlement.amount === 0;

  function edit(next: SettlementDraft) {
    setDraft(next);
    setMessage(null);
  }

  const formatMoney = (value: number) =>
    formatCurrency(value, locale, currency);

  async function accept() {
    if (view.error) {
      setMessage({
        text: t(
          view.error === "discount"
            ? "mobile.visitDiscountInvalid"
            : "mobile.paymentAmountInvalid",
        ),
        isError: true,
      });
      return;
    }
    const { amount } = view.settlement;
    if (amount > 0 && !method) {
      setMessage({ text: t("mobile.paymentMethodRequired"), isError: true });
      return;
    }
    setBusyId("new");
    // On success the parent shows the confirmation instead of this form.
    const change = await onSettle({
      ...view.settlement,
      method: amount > 0 ? method : null,
    });
    setBusyId(null);
    if (!change) {
      setMessage({ text: t("mobile.paymentSaveFailed"), isError: true });
      return;
    }
    resetForm(change);
    await refresh();
  }

  function resetForm(change: PaymentChange) {
    setDraft(
      createSettlementDraft(
        getVisitDiscountDraft({
          discount_percent: change.discountPercent,
          list_price_amount: change.listPriceAmount,
          price_amount: change.priceAmount,
        }),
        change.paidAmount,
      ),
    );
    setMethod(null);
    setMessage(null);
    setAdding(false);
  }

  async function cancel(paymentId: string) {
    setBusyId(paymentId);
    const change = await onVoid(paymentId);
    setBusyId(null);
    if (!change) {
      setMessage({ text: t("mobile.paymentVoidFailed"), isError: true });
      return;
    }
    resetForm(change);
    await refresh();
  }

  return (
    <InfoCard>
      <Text style={styles.sectionTitle}>{t("mobile.paymentReceived")}</Text>
      <Text style={styles.helper}>
        {t("mobile.paymentPaidOf")
          .replace("{paid}", formatMoney(paidAmount))
          .replace("{price}", formatMoney(price))}
      </Text>

      {entries.length > 0 ? (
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

      {settled && !isAdding ? (
        <ActionButton
          disabled={busyId !== null}
          label={t("mobile.paymentAddMore")}
          onPress={() => {
            setMessage(null);
            setAdding(true);
          }}
          style={styles.addMore}
          variant="secondary"
        />
      ) : (
        <>
          <Text style={styles.fieldLabel}>{t("mobile.visitDiscount")}</Text>
          <View style={styles.discountRow}>
            <TextInput
              accessibilityLabel={t("mobile.visitDiscount")}
              editable={busyId === null}
              keyboardType={
                view.discount.unit === "percent" ? "number-pad" : "decimal-pad"
              }
              onChangeText={(value) =>
                edit({
                  amount: null,
                  discount: { unit: view.discount.unit, value },
                })
              }
              placeholder="0"
              placeholderTextColor={colors.secondaryText}
              selectTextOnFocus
              style={[styles.input, styles.discountInput]}
              value={view.discount.value}
            />
            <View accessibilityRole="radiogroup" style={styles.units}>
              {(["percent", "amount"] as const).map((unit) => (
                <ChoiceChip
                  accessibilityLabel={
                    unit === "percent"
                      ? t("mobile.visitDiscountPercent")
                      : t("mobile.visitDiscountAmount")
                  }
                  disabled={busyId !== null}
                  key={unit}
                  label={unit === "percent" ? "%" : currency}
                  onPress={() => {
                    if (unit === view.discount.unit) return;
                    // 100 CZK must not turn into 100 %.
                    edit({ amount: null, discount: { unit, value: "" } });
                  }}
                  selected={view.discount.unit === unit}
                />
              ))}
            </View>
          </View>

          <Text style={styles.fieldLabel}>
            {t("mobile.paymentAmountLabel")}
          </Text>
          <TextInput
            accessibilityLabel={t("mobile.paymentAmountLabel")}
            editable={busyId === null}
            keyboardType="decimal-pad"
            onChangeText={(amount) => edit({ ...draft, amount })}
            placeholder="0"
            placeholderTextColor={colors.secondaryText}
            selectTextOnFocus
            style={styles.input}
            value={view.amount}
          />
          {view.automaticDiscount > 0 ? (
            <Text accessibilityLiveRegion="polite" style={styles.hint}>
              {t("mobile.paymentAutomaticDiscount").replace(
                "{amount}",
                formatMoney(view.automaticDiscount),
              )}
            </Text>
          ) : null}
          {isFree ? null : (
            <View accessibilityRole="radiogroup" style={styles.chips}>
              {selectablePaymentMethods.map((option) => (
                <ChoiceChip
                  disabled={busyId !== null}
                  key={option}
                  label={t(methodLabelKeys[option])}
                  onPress={() => {
                    setMethod(option);
                    setMessage(null);
                  }}
                  selected={method === option}
                />
              ))}
            </View>
          )}
          <ActionButton
            disabled={busyId !== null}
            label={t(
              isFree ? "mobile.paymentFinishFree" : "mobile.paymentAccept",
            )}
            loading={busyId === "new"}
            onPress={() => void accept()}
            variant="primary"
          />
        </>
      )}
      {message ? (
        <Text
          accessibilityRole="alert"
          style={message.isError ? styles.error : styles.helper}
        >
          {message.text}
        </Text>
      ) : null}
    </InfoCard>
  );
}

function ChoiceChip({
  accessibilityLabel,
  disabled,
  label,
  onPress,
  selected,
}: {
  readonly accessibilityLabel?: string;
  readonly disabled: boolean;
  readonly label: string;
  readonly onPress: () => void;
  readonly selected: boolean;
}) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  addMore: { marginTop: 12 },
  chip: {
    alignItems: "center",
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 14,
  },
  chipSelected: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  chipText: { ...typography.label, color: colors.primaryText },
  chipTextSelected: { color: colors.accent, fontWeight: "700" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  discountInput: { flex: 1, marginBottom: 0, marginTop: 0, minWidth: 0 },
  discountRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },
  eetError: { color: colors.danger },
  fieldLabel: {
    ...typography.caption,
    color: colors.primaryText,
    fontWeight: "600",
    marginTop: 12,
  },
  error: { ...typography.caption, color: colors.danger, marginTop: 12 },
  helper: { ...typography.body, color: colors.secondaryText },
  hint: { ...typography.caption, color: colors.accent, marginBottom: 12 },
  input: {
    ...typography.input,
    borderColor: colors.border,
    borderRadius: radii.control,
    borderWidth: 1,
    color: colors.primaryText,
    marginBottom: 12,
    marginTop: 8,
    minHeight: 52,
    paddingHorizontal: 16,
  },
  list: { gap: 8, marginTop: 12 },
  row: { alignItems: "center", flexDirection: "row", gap: 8 },
  rowAmount: { ...typography.body, color: colors.primaryText },
  rowMeta: { ...typography.caption, color: colors.secondaryText },
  rowText: { flex: 1, gap: 2 },
  sectionTitle: {
    ...typography.section,
    color: colors.primaryText,
    marginBottom: 12,
  },
  units: { flexDirection: "row", gap: 6 },
  voided: { color: colors.secondaryText, textDecorationLine: "line-through" },
});
