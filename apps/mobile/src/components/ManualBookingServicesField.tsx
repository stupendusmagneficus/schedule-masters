import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import {
  formatCurrency,
  formatDuration,
  type MessageKey,
  type SupportedLocale,
} from "@schedule-app/i18n";
import { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  type BookingLine,
  countLinesOfService,
  createBookingLine,
  moveBookingLine,
  removeBookingLine,
  removeLastLineOfService,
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
import { ActionButton } from "./ActionButton";
import { DiscountBadge } from "./DiscountBadge";
import { DurationValueButton } from "./DurationValueButton";
import { FullscreenModal } from "./FullscreenModal";
import { ServiceLinePriceEditor } from "./ServiceLinePriceEditor";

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
  const [pendingLines, setPendingLines] = useState<BookingLine[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [limitReached, setLimitReached] = useState(false);
  const [currencyMismatch, setCurrencyMismatch] = useState(false);
  // The line whose price is being edited; a service can repeat.
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const selectedLines = resolveBookingLines(lines, services);
  const categories = useMemo(
    () =>
      [
        ...new Set(
          services
            .map((service) => service.category?.trim())
            .filter((value): value is string => Boolean(value)),
        ),
      ].sort((left, right) => left.localeCompare(right, locale)),
    [locale, services],
  );
  const filteredServices = services.filter((service) => {
    const matchesCategory =
      category === null || (service.category?.trim() || "") === category;
    const query = search.trim().toLocaleLowerCase(locale);
    const matchesSearch =
      !query ||
      service.name.toLocaleLowerCase(locale).includes(query) ||
      service.description?.toLocaleLowerCase(locale).includes(query) ||
      service.category?.toLocaleLowerCase(locale).includes(query);
    return matchesCategory && matchesSearch;
  });
  const groupedServices = useMemo(() => {
    const groups = new Map<string, Service[]>();
    for (const service of filteredServices) {
      const name = service.category?.trim() || t("mobile.serviceUncategorized");
      groups.set(name, [...(groups.get(name) ?? []), service]);
    }
    return [...groups.entries()].sort(([left], [right]) => {
      if (left === t("mobile.serviceUncategorized")) return 1;
      if (right === t("mobile.serviceUncategorized")) return -1;
      return left.localeCompare(right, locale);
    });
  }, [filteredServices, locale, t]);
  const durations = selectedLines.map((line) => line.durationMinutes);
  const totalDuration = getVisitDuration(durations);
  const totalPrice = selectedLines.reduce(
    (total, { price }) => total + price.price,
    0,
  );
  const currency = selectedLines[0]?.service.currency;

  function close() {
    setOpen(false);
    setSearch("");
    setCategory(null);
    setLimitReached(false);
    setCurrencyMismatch(false);
  }

  /** Adds one more line of the service; the same service may repeat. */
  function addService(service: Service) {
    if (pendingLines.length >= MANUAL_BOOKING_MAX_SERVICES) {
      setLimitReached(true);
      return;
    }
    const selectedCurrency = resolveBookingLines(pendingLines, services)[0]
      ?.service.currency;
    if (selectedCurrency && service.currency !== selectedCurrency) {
      setCurrencyMismatch(true);
      return;
    }
    setLimitReached(false);
    setCurrencyMismatch(false);
    setPendingLines([...pendingLines, createBookingLine(service.id)]);
  }

  function removeService(service: Service) {
    setLimitReached(false);
    setCurrencyMismatch(false);
    setPendingLines(removeLastLineOfService(pendingLines, service.id));
  }

  function openPicker() {
    setPendingLines([...lines]);
    setOpen(true);
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.sectionTitle}>
          {t("mobile.manualBookingServices")}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={openPicker}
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
                          setCurrencyMismatch(false);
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
      <FullscreenModal
        closeIcon="chevron-left"
        closeLabel={t("common.back")}
        onClose={close}
        title={t("mobile.manualBookingAddService")}
        visible={isOpen}
        footer={
          <ActionButton
            label={t("common.done")}
            onPress={() => {
              setEditingKey(null);
              onChange(pendingLines);
              close();
            }}
            variant="primary"
          />
        }
      >
        <View style={styles.picker}>
          <View style={styles.searchBox}>
            <MaterialCommunityIcons
              color={colors.secondaryText}
              name="magnify"
              size={22}
            />
            <TextInput
              accessibilityLabel={t("mobile.serviceSearch")}
              onChangeText={setSearch}
              placeholder={t("mobile.serviceSearch")}
              placeholderTextColor={colors.secondaryText}
              returnKeyType="search"
              style={styles.searchInput}
              value={search}
            />
          </View>
          {categories.length ? (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.categories}
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.categoryScroller}
            >
              <CategoryChip
                active={category === null}
                label={t("mobile.serviceAllCategories")}
                onPress={() => setCategory(null)}
              />
              {categories.map((item) => (
                <CategoryChip
                  active={category === item}
                  key={item}
                  label={item}
                  onPress={() => setCategory(category === item ? null : item)}
                />
              ))}
            </ScrollView>
          ) : null}
          {limitReached ? (
            <Text accessibilityRole="alert" style={styles.limitMessage}>
              {t("mobile.manualBookingServiceLimitReached")}
            </Text>
          ) : null}
          {currencyMismatch ? (
            <Text accessibilityRole="alert" style={styles.limitMessage}>
              {t("mobile.manualBookingCurrencyMismatch")}
            </Text>
          ) : null}
          <ScrollView
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            keyboardDismissMode="interactive"
            contentContainerStyle={styles.serviceList}
          >
            {groupedServices.length ? (
              groupedServices.map(([group, items]) => (
                <View key={group} style={styles.group}>
                  {category === null && groupedServices.length > 1 ? (
                    <Text style={styles.categoryHeading}>{group}</Text>
                  ) : null}
                  {items.map((service) => {
                    const count = countLinesOfService(pendingLines, service.id);
                    const selected = count > 0;
                    return (
                      <Pressable
                        accessibilityHint={t("mobile.manualBookingAddOneMore")}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        accessibilityValue={
                          selected ? { text: `× ${count}` } : undefined
                        }
                        key={service.id}
                        onPress={() => addService(service)}
                        style={[
                          styles.serviceOption,
                          selected && styles.optionSelected,
                        ]}
                      >
                        <View style={styles.serviceCopy}>
                          <Text style={styles.serviceName}>{service.name}</Text>
                          {service.description ? (
                            <Text style={styles.description} numberOfLines={2}>
                              {service.description}
                            </Text>
                          ) : null}
                          <Text style={styles.detail}>
                            {formatDuration(service.duration_minutes, locale)} ·{" "}
                            {formatCurrency(
                              service.price_amount,
                              locale,
                              service.currency,
                            )}
                          </Text>
                        </View>
                        {selected ? (
                          <View style={styles.counter}>
                            <Pressable
                              accessibilityLabel={`${t("mobile.manualBookingRemoveOne")} ${service.name}`}
                              accessibilityRole="button"
                              hitSlop={8}
                              onPress={() => removeService(service)}
                              style={({ pressed }) => [
                                styles.counterButton,
                                pressed && styles.pressed,
                              ]}
                            >
                              <MaterialCommunityIcons
                                color={colors.accent}
                                name="minus"
                                size={18}
                              />
                            </Pressable>
                            <Text style={styles.counterValue}>{count}</Text>
                            <MaterialCommunityIcons
                              color={colors.accent}
                              name="plus-circle"
                              size={24}
                            />
                          </View>
                        ) : (
                          <MaterialCommunityIcons
                            color={colors.border}
                            name="plus-circle-outline"
                            size={24}
                          />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              ))
            ) : (
              <Text style={styles.helper}>
                {t("mobile.serviceSearchEmpty")}
              </Text>
            )}
          </ScrollView>
        </View>
      </FullscreenModal>
    </View>
  );
}

function CategoryChip({
  active,
  label,
  onPress,
}: {
  readonly active: boolean;
  readonly label: string;
  readonly onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.categoryChip, active && styles.categoryChipActive]}
    >
      <Text style={[styles.categoryText, active && styles.categoryTextActive]}>
        {label}
      </Text>
    </Pressable>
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
  categories: {
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
  },
  categoryChip: {
    alignSelf: "center",
    borderColor: colors.border,
    borderRadius: radii.control,
    borderWidth: 1,
    flexShrink: 0,
    height: 44,
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  categoryChipActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  categoryScroller: { flexGrow: 0 },
  categoryHeading: {
    ...typography.caption,
    color: colors.secondaryText,
    fontWeight: "700",
  },
  categoryText: { ...typography.caption, color: colors.primaryText },
  categoryTextActive: { color: colors.accent, fontWeight: "700" },
  container: { gap: 10, marginTop: 16 },
  counter: { alignItems: "center", flexDirection: "row", gap: 10 },
  counterButton: {
    alignItems: "center",
    borderColor: colors.accent,
    borderRadius: 999,
    borderWidth: 1,
    height: 28,
    justifyContent: "center",
    width: 28,
  },
  counterValue: {
    ...typography.label,
    color: colors.accent,
    fontWeight: "700",
    minWidth: 14,
    textAlign: "center",
  },
  description: { ...typography.caption, color: colors.secondaryText },
  detail: { ...typography.caption, color: colors.secondaryText },
  group: { gap: 8 },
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
  limitMessage: { ...typography.caption, color: colors.danger, paddingTop: 12 },
  optionSelected: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  picker: { flex: 1, paddingHorizontal: 20, paddingTop: 12 },
  pressed: { opacity: 0.75 },
  searchBox: {
    alignItems: "center",
    borderColor: colors.border,
    borderRadius: radii.control,
    borderWidth: 1,
    flexDirection: "row",
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 14,
  },
  searchInput: {
    ...typography.input,
    color: colors.primaryText,
    flex: 1,
    paddingVertical: 8,
  },
  sectionTitle: {
    ...typography.label,
    color: colors.primaryText,
    fontWeight: "700",
  },
  selectedList: { gap: 8 },
  selectedHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
    minHeight: 64,
    paddingVertical: 8,
  },
  selectedRow: {
    backgroundColor: colors.subtleSurface,
    borderLeftColor: colors.accent,
    borderLeftWidth: 3,
    borderRadius: radii.surface,
    paddingLeft: 12,
  },
  serviceCopy: { flex: 1, gap: 2 },
  serviceList: { gap: 14, paddingBottom: 24 },
  serviceName: {
    ...typography.label,
    color: colors.primaryText,
    fontWeight: "600",
  },
  serviceOption: {
    alignItems: "center",
    borderColor: colors.borderSubtle,
    borderRadius: radii.surface,
    borderWidth: 1,
    flexDirection: "row",
    gap: 10,
    minHeight: 64,
    paddingHorizontal: 14,
    paddingVertical: 10,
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
  catalogPrice: {
    ...typography.caption,
    color: colors.secondaryText,
    textDecorationLine: "line-through",
  },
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
  summaryValue: { color: colors.primaryText },
});
