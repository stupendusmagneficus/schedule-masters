import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import type { MessageKey, SupportedLocale } from "@schedule-app/i18n";
import { formatCurrency, formatDuration } from "@schedule-app/i18n";
import { useRef, useState } from "react";
import {
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  TextInput,
  type TextStyle,
  View,
  type ViewStyle,
} from "react-native";
import {
  type BookingLine,
  resolveBookingLines,
} from "../features/appointments/bookingLines";
import {
  editLinePriceDraft,
  getLineDiscountPercent,
  type LinePrice,
  type LinePriceDraft,
  toLinePriceDraft,
} from "../features/appointments/linePrice";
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
import { methodLabelKeys } from "./paymentMethodLabels";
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
  // Lines whose fields hold no valid price; nothing may be saved then.
  const [invalidKeys, setInvalidKeys] = useState<readonly string[]>([]);
  const [isPicking, setPicking] = useState(false);
  const [isSaving, setSaving] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const view = getCheckoutView(draft, paidForServices);
  const isFree = view.checkout?.amount === 0;
  const isPriceInvalid = invalidKeys.length > 0;
  const isBusy = disabled || isSaving;
  const formatMoney = (value: number) =>
    formatCurrency(value, locale, currency);

  function edit(next: Partial<CheckoutDraft>) {
    // The total follows the services and the tip until it is typed itself.
    setDraft((current) => ({ ...current, amount: null, ...next }));
    setError(null);
  }

  function changePrice(key: string, price: LinePrice | null) {
    setInvalidKeys((keys) => [
      ...keys.filter((item) => item !== key),
      ...(price ? [] : [key]),
    ]);
    if (!price) return;
    edit({
      lines: draft.lines.map((line) =>
        line.key === key ? { ...line, price } : line,
      ),
    });
  }

  function removeLine(key: string) {
    setInvalidKeys((keys) => keys.filter((item) => item !== key));
    edit({ lines: draft.lines.filter((line) => line.key !== key) });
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
        {draft.lines.map((line) => (
          <CheckoutLineFields
            currency={currency}
            disabled={isBusy}
            key={line.key}
            line={line}
            locale={locale}
            onChange={(price) => changePrice(line.key, price)}
            onRemove={
              draft.lines.length > 1 ? () => removeLine(line.key) : undefined
            }
            t={t}
          />
        ))}
      </View>
      {services.length > 0 &&
      draft.lines.length < MANUAL_BOOKING_MAX_SERVICES ? (
        <ActionButton
          disabled={isBusy}
          label={t("mobile.manualBookingAddService")}
          onPress={() => setPicking(true)}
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

/** Price and discount of one service, always open; its total follows them. */
function CheckoutLineFields({
  currency,
  disabled,
  line,
  locale,
  onChange,
  onRemove,
  t,
}: {
  readonly currency: string;
  readonly disabled: boolean;
  readonly line: CheckoutLine;
  readonly locale: SupportedLocale;
  /** Null while the fields hold no valid price. */
  readonly onChange: (price: LinePrice | null) => void;
  readonly onRemove?: () => void;
  readonly t: (key: MessageKey) => string;
}) {
  const [draft, setDraft] = useState(() => toLinePriceDraft(line.price));
  const [invalidField, setInvalidField] = useState<"percent" | "price" | null>(
    null,
  );

  function edit(field: "percent" | "price", value: string) {
    const next = editLinePriceDraft(draft, field, value);
    setDraft(next.draft);
    setInvalidField(next.line ? null : field);
    onChange(next.line);
  }

  const renderField = (
    field: keyof Pick<LinePriceDraft, "percent" | "price">,
    label: string,
    unit: string,
  ) => (
    <View style={field === "price" ? styles.priceField : styles.percentField}>
      <Text style={styles.meta}>{label}</Text>
      <AmountInput
        accessibilityLabel={`${label}, ${unit}, ${line.name}`}
        boxStyle={styles.lineInput}
        disabled={disabled}
        inputStyle={styles.lineInputText}
        isInvalid={invalidField === field}
        onChange={(value) => edit(field, value)}
        unit={unit}
        value={draft[field]}
      />
    </View>
  );

  return (
    <View style={styles.line}>
      <View style={styles.lineHeader}>
        <View style={styles.lineCopy}>
          <Text style={styles.lineName}>{line.name}</Text>
          <Text style={styles.meta}>
            {formatDuration(line.durationMinutes, locale)}
          </Text>
        </View>
        {onRemove ? (
          <Pressable
            accessibilityLabel={`${t("mobile.manualBookingRemoveService")} ${line.name}`}
            accessibilityRole="button"
            disabled={disabled}
            onPress={onRemove}
            style={({ pressed }) => [
              styles.removeButton,
              pressed && styles.pressed,
            ]}
          >
            <MaterialCommunityIcons
              color={colors.secondaryText}
              name="close"
              size={20}
            />
          </Pressable>
        ) : null}
      </View>
      <View style={styles.lineFields}>
        {renderField("price", t("mobile.linePrice"), currency)}
        {renderField("percent", t("mobile.visitDiscount"), "%")}
        <View style={styles.lineTotal}>
          <Text style={styles.meta}>{t("mobile.lineTotal")}</Text>
          <Text
            adjustsFontSizeToFit
            numberOfLines={1}
            style={[
              styles.lineTotalValue,
              getLineDiscountPercent(line.price) > 0 && styles.discounted,
            ]}
          >
            {formatCurrency(line.price.price, locale, currency)}
          </Text>
        </View>
      </View>
      {invalidField ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {t("mobile.linePriceInvalid")}
        </Text>
      ) : null}
    </View>
  );
}

/** A number with its unit; a tap anywhere in the box starts typing. */
function AmountInput({
  accessibilityLabel,
  boxStyle,
  disabled,
  inputStyle,
  isInvalid,
  onChange,
  unit,
  value,
}: {
  readonly accessibilityLabel: string;
  readonly boxStyle?: StyleProp<ViewStyle>;
  readonly disabled: boolean;
  readonly inputStyle?: StyleProp<TextStyle>;
  readonly isInvalid: boolean;
  readonly onChange: (value: string) => void;
  readonly unit: string;
  readonly value: string;
}) {
  const inputRef = useRef<TextInput>(null);

  return (
    <Pressable
      accessible={false}
      disabled={disabled}
      onPress={() => inputRef.current?.focus()}
      style={[styles.inputBox, boxStyle, isInvalid && styles.inputError]}
      tabIndex={-1}
    >
      <TextInput
        accessibilityLabel={accessibilityLabel}
        editable={!disabled}
        keyboardType="decimal-pad"
        onChangeText={onChange}
        placeholder="0"
        placeholderTextColor={colors.secondaryText}
        ref={inputRef}
        selectTextOnFocus
        style={[styles.input, inputStyle]}
        value={value}
      />
      <Text style={styles.meta}>{unit}</Text>
    </Pressable>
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
      <AmountInput
        accessibilityLabel={label}
        disabled={disabled}
        inputStyle={isTotal && styles.totalInput}
        isInvalid={isInvalid}
        onChange={onChange}
        unit={currency}
        value={value}
      />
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
  error: { ...typography.caption, color: colors.danger },
  fieldLabel: { ...typography.body, color: colors.primaryText, flex: 1 },
  fieldRow: { alignItems: "center", flexDirection: "row", gap: 12 },
  hint: { ...typography.caption, color: colors.accent },
  input: {
    alignSelf: "stretch",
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
  discounted: { color: colors.accent },
  line: {
    borderBottomColor: colors.borderSubtle,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
    paddingVertical: 14,
  },
  lineFields: { flexDirection: "row", gap: 10 },
  lineHeader: { alignItems: "flex-start", flexDirection: "row", gap: 10 },
  lineInput: { paddingHorizontal: 12, width: "100%" },
  lineInputText: { textAlign: "left" },
  lineName: {
    ...typography.body,
    color: colors.primaryText,
    fontWeight: "600",
  },
  lineTotal: { alignItems: "flex-end", flex: 1, gap: 4, minWidth: 0 },
  lineTotalValue: {
    ...typography.body,
    color: colors.primaryText,
    fontWeight: "700",
    lineHeight: 48,
  },
  percentField: { gap: 4, width: 84 },
  priceField: { gap: 4, width: 124 },
  removeButton: {
    alignItems: "center",
    height: 44,
    justifyContent: "center",
    marginRight: -12,
    marginTop: -10,
    width: 44,
  },
  lineCopy: { flex: 1, gap: 2, minWidth: 0 },
  meta: { ...typography.caption, color: colors.secondaryText },
  pressed: { opacity: 0.7 },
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
