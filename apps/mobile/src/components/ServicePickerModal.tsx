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
  removeLastLineOfService,
  resolveBookingLines,
} from "../features/appointments/bookingLines";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import type { Service } from "../types";
import { ActionButton } from "./ActionButton";
import { FullscreenModal } from "./FullscreenModal";

type ServicePickerModalProps = {
  /** Only this currency can be added; without it the first service sets it. */
  readonly currency?: string;
  /** What is selected when the picker opens. */
  readonly lines: readonly BookingLine[];
  readonly locale: SupportedLocale;
  readonly maxServices: number;
  readonly onClose: () => void;
  readonly onDone: (lines: BookingLine[]) => void;
  readonly services: readonly Service[];
  readonly t: (key: MessageKey) => string;
};

/** Full-screen catalog to add services; mount it only while it is open. */
export function ServicePickerModal({
  currency,
  lines,
  locale,
  maxServices,
  onClose,
  onDone,
  services,
  t,
}: ServicePickerModalProps) {
  const [pendingLines, setPendingLines] = useState<BookingLine[]>([...lines]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [limitReached, setLimitReached] = useState(false);
  const [currencyMismatch, setCurrencyMismatch] = useState(false);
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

  /** Adds one more line of the service; the same service may repeat. */
  function addService(service: Service) {
    if (pendingLines.length >= maxServices) {
      setLimitReached(true);
      return;
    }
    const selectedCurrency =
      currency ??
      resolveBookingLines(pendingLines, services)[0]?.service.currency;
    if (
      selectedCurrency &&
      service.currency.trim() !== selectedCurrency.trim()
    ) {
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

  return (
    <FullscreenModal
      closeIcon="chevron-left"
      closeLabel={t("common.back")}
      onClose={onClose}
      title={t("mobile.manualBookingAddService")}
      visible
      footer={
        <ActionButton
          label={t("common.done")}
          onPress={() => onDone(pendingLines)}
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
            <Text style={styles.helper}>{t("mobile.serviceSearchEmpty")}</Text>
          )}
        </ScrollView>
      </View>
    </FullscreenModal>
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

const styles = StyleSheet.create({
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
  categoryHeading: {
    ...typography.caption,
    color: colors.secondaryText,
    fontWeight: "700",
  },
  categoryScroller: { flexGrow: 0 },
  categoryText: { ...typography.caption, color: colors.primaryText },
  categoryTextActive: { color: colors.accent, fontWeight: "700" },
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
  helper: { ...typography.caption, color: colors.secondaryText },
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
});
