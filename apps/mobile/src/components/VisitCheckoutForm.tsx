import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import type { MessageKey, SupportedLocale } from "@schedule-app/i18n";
import { formatCurrency, formatDuration } from "@schedule-app/i18n";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import {
  type BookingLine,
  resolveBookingLines,
} from "../features/appointments/bookingLines";
import { getLineDiscountPercent } from "../features/appointments/linePrice";
import { MANUAL_BOOKING_MAX_SERVICES } from "../features/appointments/manualBooking";
import {
  type SelectablePaymentMethod,
  selectablePaymentMethods,
} from "../features/finance/appointmentPayments";
import {
  type CheckoutDraft,
  type CheckoutLine,
  getCheckoutView,
  type VisitCheckout,
} from "../features/finance/checkout";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import type { Service } from "../types";
import { ActionButton } from "./ActionButton";
import { DiscountBadge } from "./DiscountBadge";
import { methodLabelKeys } from "./paymentMethodLabels";
import { ServiceLinePriceEditor } from "./ServiceLinePriceEditor";
import { ServicePickerModal } from "./ServicePickerModal";

type VisitCheckoutFormProps = {
  readonly currency: string;
  readonly disabled: boolean;
  /** Services of the visit with what they cost now. */
  readonly initialLines: readonly CheckoutLine[];
  readonly locale: SupportedLocale;
  /** Saves everything; resolves false when it failed. */
  readonly onSubmit: (
    checkout: VisitCheckout,
    method: SelectablePaymentMethod | null,
  ) => Promise<boolean>;
  /** Received earlier for the services, without tips. */
  readonly paidForServices: number;
  /** Catalog for a service added while paying. */
  readonly services: readonly Service[];
  readonly t: (key: MessageKey) => string;
};

/**
 * Taking payment: every service with its own price and discount, a tip, and
 * the total. The amount can be typed too: less becomes a discount, more a tip.
 */
export function VisitCheckoutForm({
  currency,
  disabled,
  initialLines,
  locale,
  onSubmit,
  paidForServices,
  services,
  t,
}: VisitCheckoutFormProps) {
  const [draft, setDraft] = useState<CheckoutDraft>({
    amount: null,
    lines: initialLines,
    tip: "",
  });
  const [method, setMethod] = useState<SelectablePaymentMethod | null>(null);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [isPriceInvalid, setPriceInvalid] = useState(false);
  const [isPicking, setPicking] = useState(false);
  const [isSaving, setSaving] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const view = getCheckoutView(draft, paidForServices);
  const isFree = view.checkout?.amount === 0;
  const isBusy = disabled || isSaving;
  const formatMoney = (value: number) =>
    formatCurrency(value, locale, currency);

  function edit(next: Partial<CheckoutDraft>) {
    // The total follows the services and the tip until it is typed itself.
    setDraft((current) => ({ ...current, amount: null, ...next }));
    setError(null);
  }

  function addServices(added: readonly BookingLine[]) {
    edit({
      lines: [
        ...draft.lines,
        ...resolveBookingLines(added, services).map(
          ({ line, price, service }) => ({
            durationMinutes: service.duration_minutes,
            key: line.key,
            name: service.name,
            position: null,
            price,
            serviceId: service.id,
          }),
        ),
      ],
    });
    setPicking(false);
  }

  async function submit() {
    if (!view.checkout) {
      setError(
        view.error === "tip"
          ? "mobile.tipInvalid"
          : "mobile.paymentAmountInvalid",
      );
      return;
    }
    if (!isFree && !method) {
      setError("mobile.paymentMethodRequired");
      return;
    }
    setSaving(true);
    const saved = await onSubmit(view.checkout, isFree ? null : method);
    setSaving(false);
    if (!saved) setError("mobile.paymentSaveFailed");
  }

  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>{t("mobile.services")}</Text>
      <View>
        {draft.lines.map((line) => {
          const percent = getLineDiscountPercent(line.price);
          const isOpen = openKey === line.key;
          return (
            <View key={line.key} style={styles.line}>
              <Pressable
                accessibilityLabel={`${line.name}, ${formatMoney(line.price.price)}`}
                accessibilityRole="button"
                accessibilityState={{
                  disabled: isBusy || isPriceInvalid,
                  expanded: isOpen,
                }}
                disabled={isBusy || isPriceInvalid}
                onPress={() => setOpenKey(isOpen ? null : line.key)}
                style={({ pressed }) => [
                  styles.lineHeader,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.lineCopy}>
                  <Text style={styles.lineName}>{line.name}</Text>
                  <Text style={styles.meta}>
                    {formatDuration(line.durationMinutes, locale)}
                  </Text>
                </View>
                <View style={styles.linePrice}>
                  <Text style={styles.price}>
                    {formatMoney(line.price.price)}
                  </Text>
                  {percent > 0 ? (
                    <View style={styles.discountRow}>
                      <DiscountBadge locale={locale} percent={percent} />
                      <Text style={styles.original}>
                        {formatMoney(line.price.listPrice)}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <MaterialCommunityIcons
                  color={colors.secondaryText}
                  name={isOpen ? "chevron-up" : "chevron-down"}
                  size={22}
                />
              </Pressable>
              {isOpen ? (
                <View style={styles.editor}>
                  <ServiceLinePriceEditor
                    currency={currency}
                    line={line.price}
                    onChange={(price) =>
                      edit({
                        lines: draft.lines.map((item) =>
                          item.key === line.key ? { ...item, price } : item,
                        ),
                      })
                    }
                    onDone={() => setOpenKey(null)}
                    onInvalidChange={setPriceInvalid}
                    t={t}
                  />
                  {draft.lines.length > 1 ? (
                    <ActionButton
                      accessibilityLabel={`${t("mobile.manualBookingRemoveService")} ${line.name}`}
                      disabled={isBusy}
                      label={t("mobile.manualBookingRemoveService")}
                      onPress={() => {
                        setOpenKey(null);
                        edit({
                          lines: draft.lines.filter(
                            (item) => item.key !== line.key,
                          ),
                        });
                      }}
                      size="compact"
                      variant="quiet"
                    />
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
      {services.length > 0 &&
      draft.lines.length < MANUAL_BOOKING_MAX_SERVICES ? (
        <ActionButton
          disabled={isBusy || isPriceInvalid}
          label={t("mobile.manualBookingAddService")}
          onPress={() => {
            setOpenKey(null);
            setPicking(true);
          }}
          size="compact"
          variant="secondary"
        />
      ) : null}

      <MoneyField
        currency={currency}
        disabled={isBusy}
        isInvalid={view.error === "tip"}
        label={t("mobile.tip")}
        onChange={(tip) => edit({ tip })}
        value={draft.tip}
      />

      <View style={styles.summary}>
        {view.discountTotal > 0 ? (
          <>
            <SummaryRow
              label={t("mobile.checkoutWithoutDiscount")}
              value={formatMoney(view.listTotal)}
            />
            <SummaryRow
              label={t("mobile.visitDiscount")}
              value={`−${formatMoney(view.discountTotal)}`}
            />
          </>
        ) : null}
        {paidForServices > 0 ? (
          <SummaryRow
            label={t("mobile.checkoutPaidEarlier")}
            value={formatMoney(paidForServices)}
          />
        ) : null}
        <MoneyField
          currency={currency}
          disabled={isBusy}
          isInvalid={view.error === "amount"}
          isTotal
          label={t("mobile.checkoutToPay")}
          onChange={(amount) => {
            setDraft((current) => ({ ...current, amount }));
            setError(null);
          }}
          value={view.amount}
        />
        {view.automaticDiscount > 0 || view.automaticTip > 0 ? (
          <Text accessibilityLiveRegion="polite" style={styles.hint}>
            {view.automaticTip > 0
              ? t("mobile.checkoutAutomaticTip").replace(
                  "{amount}",
                  formatMoney(view.automaticTip),
                )
              : t("mobile.paymentAutomaticDiscount").replace(
                  "{amount}",
                  formatMoney(view.automaticDiscount),
                )}
          </Text>
        ) : null}
      </View>

      {isFree ? null : (
        <View accessibilityRole="radiogroup" style={styles.chips}>
          {selectablePaymentMethods.map((option) => (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{
                checked: method === option,
                disabled: isBusy,
              }}
              disabled={isBusy}
              key={option}
              onPress={() => {
                setMethod(option);
                setError(null);
              }}
              style={[styles.chip, method === option && styles.chipSelected]}
            >
              <Text
                style={[
                  styles.chipText,
                  method === option && styles.chipTextSelected,
                ]}
              >
                {t(methodLabelKeys[option])}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {t(error)}
        </Text>
      ) : null}
      <ActionButton
        disabled={isBusy || isPriceInvalid}
        label={t(isFree ? "mobile.paymentFinishFree" : "mobile.paymentAccept")}
        loading={isSaving}
        onPress={() => void submit()}
        variant="primary"
      />
      {isPicking ? (
        <ServicePickerModal
          currency={currency}
          lines={[]}
          locale={locale}
          maxServices={MANUAL_BOOKING_MAX_SERVICES - draft.lines.length}
          onClose={() => setPicking(false)}
          onDone={addServices}
          services={services}
          t={t}
        />
      ) : null}
    </View>
  );
}

function MoneyField({
  currency,
  disabled,
  isInvalid,
  isTotal = false,
  label,
  onChange,
  value,
}: {
  readonly currency: string;
  readonly disabled: boolean;
  readonly isInvalid: boolean;
  readonly isTotal?: boolean;
  readonly label: string;
  readonly onChange: (value: string) => void;
  readonly value: string;
}) {
  return (
    <View style={styles.fieldRow}>
      <Text style={[styles.fieldLabel, isTotal && styles.totalLabel]}>
        {label}
      </Text>
      <View style={[styles.inputBox, isInvalid && styles.inputError]}>
        <TextInput
          accessibilityLabel={label}
          editable={!disabled}
          keyboardType="decimal-pad"
          onChangeText={onChange}
          placeholder="0"
          placeholderTextColor={colors.secondaryText}
          selectTextOnFocus
          style={[styles.input, isTotal && styles.totalInput]}
          value={value}
        />
        <Text style={styles.meta}>{currency}</Text>
      </View>
    </View>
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
    <View style={styles.summaryRow}>
      <Text style={styles.summaryText}>{label}</Text>
      <Text style={styles.summaryText}>{value}</Text>
    </View>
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
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  container: { gap: 14 },
  discountRow: { alignItems: "center", flexDirection: "row", gap: 6 },
  editor: { gap: 4, paddingBottom: 8 },
  error: { ...typography.caption, color: colors.danger },
  fieldLabel: { ...typography.body, color: colors.primaryText, flex: 1 },
  fieldRow: { alignItems: "center", flexDirection: "row", gap: 12 },
  hint: { ...typography.caption, color: colors.accent },
  input: {
    ...typography.input,
    color: colors.primaryText,
    flex: 1,
    minWidth: 0,
    paddingVertical: 0,
    textAlign: "right",
  },
  inputBox: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.control,
    borderWidth: 1,
    flexDirection: "row",
    gap: 6,
    height: 48,
    paddingHorizontal: 14,
    width: 168,
  },
  inputError: { borderColor: colors.danger },
  line: {
    borderBottomColor: colors.borderSubtle,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  lineCopy: { flex: 1, gap: 2, minWidth: 0 },
  lineHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    minHeight: 56,
    paddingVertical: 8,
  },
  lineName: { ...typography.body, color: colors.primaryText },
  linePrice: { alignItems: "flex-end", gap: 4 },
  meta: { ...typography.caption, color: colors.secondaryText },
  original: {
    ...typography.caption,
    color: colors.secondaryText,
    textDecorationLine: "line-through",
  },
  pressed: { opacity: 0.7 },
  price: { ...typography.body, color: colors.primaryText, fontWeight: "600" },
  sectionTitle: { ...typography.section, color: colors.primaryText },
  summary: {
    borderTopColor: colors.borderSubtle,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
    paddingTop: 14,
  },
  summaryRow: {
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
  },
  summaryText: { ...typography.body, color: colors.secondaryText },
  totalInput: { fontWeight: "700" },
  totalLabel: { fontWeight: "700" },
});
