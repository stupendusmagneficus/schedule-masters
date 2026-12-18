import type { MessageKey, SupportedLocale } from "@schedule-app/i18n";
import { formatCurrency, formatDate } from "@schedule-app/i18n";
import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import {
  type DiscountUnit,
  parseVisitDiscount,
  type VisitDiscount,
} from "../features/appointments/visitDiscount";
import { parseAppointmentPayment } from "../features/finance/appointmentPayment";
import {
  type AppointmentPayment,
  type PaymentChange,
  type PaymentEet,
  type PaymentListEntry,
  type PaymentMethod,
  remainingAmount,
  type SelectablePaymentMethod,
  selectablePaymentMethods,
  toPaymentListEntries,
} from "../features/finance/appointmentPayments";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import { ActionButton } from "./ActionButton";
import { InfoCard } from "./InfoCard";

const methodLabelKeys: Record<PaymentMethod, MessageKey> = {
  cash: "mobile.paymentMethodCash",
  card: "mobile.paymentMethodCard",
  qr: "mobile.paymentMethodQr",
  transfer: "mobile.paymentMethodTransfer",
  unspecified: "mobile.paymentMethodUnspecified",
};

type AppointmentPaymentSectionProps = {
  readonly appointmentId: string;
  readonly currency: string;
  /** The saved discount as the field shows it. */
  readonly discountDraft: {
    readonly unit: DiscountUnit;
    readonly value: string;
  };
  /** Price before any discount; an amount discount cannot exceed it. */
  readonly listPrice: number;
  readonly locale: SupportedLocale;
  readonly paidAmount: number;
  readonly price: number;
  readonly timezone: string;
  readonly t: (key: MessageKey) => string;
  readonly loadPayments: () => Promise<AppointmentPayment[]>;
  readonly onRecord: (
    amount: number,
    method: SelectablePaymentMethod,
  ) => Promise<PaymentChange | null>;
  readonly onVoid: (paymentId: string) => Promise<PaymentChange | null>;
  /** Saves the visit discount; resolves false when it failed. */
  readonly onDiscountSave?: (discount: VisitDiscount) => Promise<boolean>;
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

function draftFor(price: number, paid: number): string {
  const remaining = remainingAmount(price, paid);
  return remaining > 0 ? String(remaining) : "";
}

/**
 * Payments of a completed visit: each accepted amount with its method, so a
 * later EET step knows which ones were paid on the spot.
 */
export function AppointmentPaymentSection({
  appointmentId,
  currency,
  discountDraft,
  listPrice,
  onDiscountSave,
  locale,
  paidAmount,
  price,
  timezone,
  t,
  loadPayments,
  onRecord,
  onVoid,
}: AppointmentPaymentSectionProps) {
  const [entries, setEntries] = useState<PaymentListEntry[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [amountDraft, setAmountDraft] = useState(() =>
    draftFor(price, paidAmount),
  );
  const [method, setMethod] = useState<SelectablePaymentMethod | null>(null);
  const [discountValue, setDiscountValue] = useState(discountDraft.value);
  const [discountUnit, setDiscountUnit] = useState(discountDraft.unit);
  const discountChanged =
    discountValue.trim() !== discountDraft.value ||
    (discountValue.trim() !== "" && discountUnit !== discountDraft.unit);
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

  // A new discount changes the price: offer the new remaining amount.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a price change refills the amount.
  useEffect(() => {
    setAmountDraft(draftFor(price, paidAmount));
  }, [price]);

  const formatMoney = (value: number) =>
    formatCurrency(value, locale, currency);

  async function accept() {
    const amount = parseAppointmentPayment(amountDraft);
    if (amount === null || amount === 0) {
      setMessage({ text: t("mobile.paymentAmountInvalid"), isError: true });
      return;
    }
    if (!method) {
      setMessage({ text: t("mobile.paymentMethodRequired"), isError: true });
      return;
    }
    setBusyId("new");
    const change = await onRecord(amount, method);
    setBusyId(null);
    if (!change) {
      setMessage({ text: t("mobile.paymentSaveFailed"), isError: true });
      return;
    }
    setAmountDraft(draftFor(price, change.paidAmount));
    setMethod(null);
    setMessage({ text: t("mobile.paymentSaved"), isError: false });
    await refresh();
  }

  async function saveDiscount() {
    if (!onDiscountSave) return;
    const parsed = parseVisitDiscount(discountValue, discountUnit, listPrice);
    if (!parsed.valid) {
      setMessage({ text: t("mobile.visitDiscountInvalid"), isError: true });
      return;
    }
    setBusyId("discount");
    const saved = await onDiscountSave(parsed.discount);
    setBusyId(null);
    setMessage(
      saved
        ? { text: t("mobile.visitDiscountSaved"), isError: false }
        : { text: t("mobile.visitDiscountSaveFailed"), isError: true },
    );
  }

  async function cancel(paymentId: string) {
    setBusyId(paymentId);
    const change = await onVoid(paymentId);
    setBusyId(null);
    if (!change) {
      setMessage({ text: t("mobile.paymentVoidFailed"), isError: true });
      return;
    }
    setAmountDraft(draftFor(price, change.paidAmount));
    setMessage(null);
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

      {onDiscountSave ? (
        <View style={styles.discount}>
          <Text style={styles.fieldLabel}>{t("mobile.visitDiscount")}</Text>
          <View style={styles.discountRow}>
            <TextInput
              accessibilityLabel={t("mobile.visitDiscount")}
              keyboardType={
                discountUnit === "percent" ? "number-pad" : "decimal-pad"
              }
              onChangeText={(value) => {
                setDiscountValue(value);
                setMessage(null);
              }}
              placeholder="0"
              placeholderTextColor={colors.secondaryText}
              style={[styles.input, styles.discountInput]}
              value={discountValue}
            />
            <View accessibilityRole="radiogroup" style={styles.unitToggle}>
              {(["percent", "amount"] as const).map((unit) => {
                const selected = discountUnit === unit;
                return (
                  <Pressable
                    accessibilityLabel={
                      unit === "percent"
                        ? t("mobile.visitDiscountPercent")
                        : t("mobile.visitDiscountAmount")
                    }
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    key={unit}
                    onPress={() => {
                      setDiscountUnit(unit);
                      setMessage(null);
                    }}
                    style={[styles.unit, selected && styles.chipSelected]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selected && styles.chipTextSelected,
                      ]}
                    >
                      {unit === "percent" ? "%" : currency}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          {discountChanged ? (
            <ActionButton
              disabled={busyId !== null}
              label={t("mobile.visitDiscountApply")}
              loading={busyId === "discount"}
              onPress={() => void saveDiscount()}
              size="compact"
              variant="secondary"
            />
          ) : null}
        </View>
      ) : null}

      <Text style={styles.fieldLabel}>{t("mobile.paymentAmountLabel")}</Text>
      <TextInput
        accessibilityLabel={t("mobile.paymentAmountLabel")}
        keyboardType="decimal-pad"
        onChangeText={(value) => {
          setAmountDraft(value);
          setMessage(null);
        }}
        placeholder="0"
        placeholderTextColor={colors.secondaryText}
        style={styles.input}
        value={amountDraft}
      />
      <View accessibilityRole="radiogroup" style={styles.chips}>
        {selectablePaymentMethods.map((option) => {
          const selected = method === option;
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              key={option}
              onPress={() => {
                setMethod(option);
                setMessage(null);
              }}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              <Text
                style={[styles.chipText, selected && styles.chipTextSelected]}
              >
                {t(methodLabelKeys[option])}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <ActionButton
        disabled={busyId !== null}
        label={t("mobile.paymentAccept")}
        loading={busyId === "new"}
        onPress={() => void accept()}
        variant="primary"
      />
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

const styles = StyleSheet.create({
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
  discount: { gap: 8 },
  discountInput: { flex: 1, marginBottom: 0, marginTop: 0, minWidth: 0 },
  discountRow: { alignItems: "center", flexDirection: "row", gap: 8 },
  eetError: { color: colors.danger },
  fieldLabel: {
    ...typography.caption,
    color: colors.primaryText,
    fontWeight: "600",
    marginTop: 12,
  },
  error: { ...typography.caption, color: colors.danger, marginTop: 12 },
  helper: { ...typography.body, color: colors.secondaryText },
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
  unit: {
    alignItems: "center",
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 44,
    minWidth: 52,
    paddingHorizontal: 12,
  },
  unitToggle: { flexDirection: "row", gap: 6 },
  sectionTitle: {
    ...typography.section,
    color: colors.primaryText,
    marginBottom: 12,
  },
  voided: { color: colors.secondaryText, textDecorationLine: "line-through" },
});
