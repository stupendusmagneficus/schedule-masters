import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import {
  formatCurrency,
  formatDuration,
  type MessageKey,
  type SupportedLocale,
} from "@schedule-app/i18n";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  type BookingLine,
  moveBookingLine,
  removeBookingLine,
  resolveBookingLines,
  setBookingLineDuration,
  setBookingLinePrice,
} from "../features/appointments/bookingLines";
import { getLineDiscountPercent } from "../features/appointments/linePrice";
import { MANUAL_BOOKING_MAX_SERVICES } from "../features/appointments/manualBooking";
import {
  canLineTakeNoTime,
  getVisitDuration,
} from "../features/appointments/visitDurations";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import type { Service } from "../types";
import { DiscountBadge } from "./DiscountBadge";
import { DurationValueButton } from "./DurationValueButton";
import { ServiceLinePriceEditor } from "./ServiceLinePriceEditor";
import { ServicePickerModal } from "./ServicePickerModal";

type ManualBookingServicesFieldProps = {
  readonly locale: SupportedLocale;
  readonly lines: readonly BookingLine[];
  /** Services were added, removed or moved, or take another time. */
  readonly onChange: (lines: BookingLine[]) => void;
  /** Only the price of a line changed. */
  readonly onChangePrices: (lines: BookingLine[]) => void;
  /** Pass a stable function (a state setter). */
  readonly onPriceInvalidChange?: (invalid: boolean) => void;
  readonly services: readonly Service[];
  readonly t: (key: MessageKey) => string;
};

export function ManualBookingServicesField({
  locale,
  lines,
  onChange,
  onChangePrices,
  onPriceInvalidChange,
  services,
  t,
}: ManualBookingServicesFieldProps) {
  const [isOpen, setOpen] = useState(false);
  // The line whose price is being edited; a service can repeat.
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const selectedLines = resolveBookingLines(lines, services);
  const durations = selectedLines.map((line) => line.durationMinutes);
  const totalDuration = getVisitDuration(durations);
  const totalPrice = selectedLines.reduce(
    (total, { price }) => total + price.price,
    0,
  );
  const currency = selectedLines[0]?.service.currency;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.sectionTitle}>
          {t("mobile.manualBookingServices")}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setOpen(true)}
          style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
        >
          <MaterialCommunityIcons color={colors.accent} name="plus" size={20} />
          <Text style={styles.addButtonText}>
            {t(
              selectedLines.length
                ? "mobile.manualBookingAddService"
                : "mobile.manualBookingChooseService",
            )}
          </Text>
        </Pressable>
      </View>

      {selectedLines.length ? (
        <View style={styles.selectedList}>
          {selectedLines.map(
            ({ durationMinutes, line, price, service }, index) => {
              const percent = getLineDiscountPercent(price);
              // Struck through: the price before discount, or the catalog
              // price when the master only changed the price.
              const original =
                percent > 0 ? price.listPrice : service.price_amount;
              const isEditing = editingKey === line.key;
              return (
                <View key={line.key} style={styles.selectedRow}>
                  <View style={styles.selectedHeader}>
                    <View style={styles.serviceCopy}>
                      <Text style={styles.serviceName}>{service.name}</Text>
                      <DurationValueButton
                        allowZero={canLineTakeNoTime(durations, index)}
                        compact
                        locale={locale}
                        minutes={durationMinutes}
                        onChange={(minutes) =>
                          onChange(
                            setBookingLineDuration(lines, line.key, minutes),
                          )
                        }
                        serviceName={service.name}
                        t={t}
                      />
                      {isEditing ? null : (
                        <Pressable
                          accessibilityHint={t(
                            "mobile.manualBookingEditPriceHint",
                          )}
                          accessibilityLabel={`${t("mobile.manualBookingServicePrice")}: ${formatCurrency(price.price, locale, service.currency)}`}
                          accessibilityRole="button"
                          hitSlop={{ bottom: 8, left: 8, right: 8, top: 0 }}
                          onPress={() => setEditingKey(line.key)}
                          style={styles.priceButton}
                        >
                          <Text style={styles.priceText}>
                            {formatCurrency(
                              price.price,
                              locale,
                              service.currency,
                            )}
                          </Text>
                          {original !== price.price ? (
                            <Text style={styles.catalogPrice}>
                              {formatCurrency(
                                original,
                                locale,
                                service.currency,
                              )}
                            </Text>
                          ) : null}
                          {percent > 0 ? (
                            <DiscountBadge locale={locale} percent={percent} />
                          ) : null}
                          <MaterialCommunityIcons
                            color={colors.accent}
                            name="pencil-outline"
                            size={14}
                          />
                        </Pressable>
                      )}
                    </View>
                    <View style={styles.rowActions}>
                      {selectedLines.length > 1 ? (
                        <>
                          <IconAction
                            disabled={index === 0}
                            label={t("mobile.manualBookingMoveServiceUp")}
                            name="arrow-up"
                            quiet
                            onPress={() => {
                              setEditingKey(null);
                              onChange(moveBookingLine(lines, line.key, -1));
                            }}
                          />
                          <IconAction
                            disabled={index === selectedLines.length - 1}
                            label={t("mobile.manualBookingMoveServiceDown")}
                            name="arrow-down"
                            quiet
                            onPress={() => {
                              setEditingKey(null);
                              onChange(moveBookingLine(lines, line.key, 1));
                            }}
                          />
                        </>
                      ) : null}
                      <IconAction
                        label={t("mobile.manualBookingRemoveService")}
                        name="close"
                        onPress={() => {
                          setEditingKey(null);
                          onChange(removeBookingLine(lines, line.key));
                        }}
                      />
                    </View>
                  </View>
                  {isEditing ? (
                    <ServiceLinePriceEditor
                      currency={service.currency.trim()}
                      line={price}
                      onChange={(next) =>
                        onChangePrices(
                          setBookingLinePrice(lines, line.key, next),
                        )
                      }
                      onDone={() => setEditingKey(null)}
                      onInvalidChange={onPriceInvalidChange}
                      t={t}
                    />
                  ) : null}
                </View>
              );
            },
          )}
        </View>
      ) : (
        <Text style={styles.helper}>
          {t("mobile.manualBookingNoServicesSelected")}
        </Text>
      )}

      {selectedLines.length ? (
        <View accessibilityLiveRegion="polite" style={styles.totalRow}>
          <Text style={styles.totalLabel}>
            {formatDuration(totalDuration, locale)} ·{" "}
            {t("mobile.manualBookingTotal")}
          </Text>
          <Text style={styles.totalValue}>
            {formatCurrency(totalPrice, locale, currency)}
          </Text>
        </View>
      ) : null}
      {isOpen ? (
        <ServicePickerModal
          lines={lines}
          locale={locale}
          maxServices={MANUAL_BOOKING_MAX_SERVICES}
          onClose={() => setOpen(false)}
          onDone={(next) => {
            setEditingKey(null);
            onChange(next);
            setOpen(false);
          }}
          services={services}
          t={t}
        />
      ) : null}
    </View>
  );
}

function IconAction({
  disabled = false,
  label,
  name,
  onPress,
  quiet = false,
}: {
  readonly disabled?: boolean;
  readonly label: string;
  readonly name: "arrow-down" | "arrow-up" | "close";
  readonly onPress: () => void;
  readonly quiet?: boolean;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.iconButton}
    >
      <MaterialCommunityIcons
        color={
          disabled
            ? colors.border
            : quiet
              ? colors.border
              : colors.secondaryText
        }
        name={name}
        size={quiet ? 17 : 20}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  addButton: {
    alignItems: "center",
    alignSelf: "flex-start",
    borderColor: colors.accent,
    borderRadius: radii.control,
    borderWidth: 1,
    flexDirection: "row",
    gap: 4,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  addButtonText: {
    ...typography.caption,
    color: colors.accent,
    fontWeight: "700",
  },
  catalogPrice: {
    ...typography.caption,
    color: colors.secondaryText,
    textDecorationLine: "line-through",
  },
  container: { gap: 10, marginTop: 16 },
  detail: { ...typography.caption, color: colors.secondaryText },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  helper: { ...typography.caption, color: colors.secondaryText },
  iconButton: {
    alignItems: "center",
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  pressed: { opacity: 0.75 },
  priceButton: {
    alignItems: "center",
    alignSelf: "flex-start",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    minHeight: 32,
  },
  priceText: { ...typography.caption, color: colors.accent, fontWeight: "700" },
  rowActions: { alignItems: "center", flexDirection: "row", gap: 0 },
  sectionTitle: {
    ...typography.label,
    color: colors.primaryText,
    fontWeight: "700",
  },
  selectedHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
    minHeight: 64,
    paddingVertical: 8,
  },
  selectedList: { gap: 8 },
  selectedRow: {
    backgroundColor: colors.subtleSurface,
    borderLeftColor: colors.accent,
    borderLeftWidth: 3,
    borderRadius: radii.surface,
    paddingLeft: 12,
  },
  serviceCopy: { flex: 1, gap: 2 },
  serviceName: {
    ...typography.label,
    color: colors.primaryText,
    fontWeight: "600",
  },
  totalLabel: { ...typography.caption, color: colors.secondaryText },
  totalRow: {
    alignItems: "center",
    borderTopColor: colors.borderSubtle,
    borderTopWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 10,
  },
  totalValue: { ...typography.label, color: colors.accent, fontWeight: "700" },
});
