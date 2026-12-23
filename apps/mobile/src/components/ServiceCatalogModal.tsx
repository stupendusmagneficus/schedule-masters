import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import {
  formatCurrency,
  formatDuration,
  type MessageKey,
  type SupportedLocale,
} from "@schedule-app/i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  filterServices,
  getServiceCategories,
  groupServicesByCategory,
  planCategoryOrder,
  type ServiceCatalogStatus,
  type ServiceDraft,
} from "../features/services/serviceCatalog";
import type { ServiceCatalogController } from "../features/services/useServiceCatalog";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import type { Service } from "../types";
import { ActionButton } from "./ActionButton";
import { BottomSheet } from "./BottomSheet";
import { FullscreenModal } from "./FullscreenModal";
import { InfoCard } from "./InfoCard";
import { ServiceEditorModal } from "./ServiceEditorModal";

type ServiceCatalogModalProps = {
  readonly controller: ServiceCatalogController;
  readonly editable: boolean;
  readonly locale: SupportedLocale;
  readonly onClose: () => void;
  readonly t: (key: MessageKey) => string;
  readonly visible: boolean;
  readonly workspaceBookingIntervalMinutes?: number;
};

export function ServiceCatalogModal({
  controller,
  editable,
  locale,
  onClose,
  t,
  visible,
  workspaceBookingIntervalMinutes,
}: ServiceCatalogModalProps) {
  const [status, setStatus] = useState<ServiceCatalogStatus>("active");
  const [query, setQuery] = useState("");
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [isEditorVisible, setEditorVisible] = useState(false);
  const [actionService, setActionService] = useState<Service | null>(null);
  const [isOrderVisible, setOrderVisible] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const pendingAction = useRef<(() => void) | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const chipsRef = useRef<ScrollView>(null);
  const sectionTops = useRef(new Map<string, number>());
  const chipLefts = useRef(new Map<string, number>());
  const sectionsTop = useRef(0);
  const tagBarHeight = useRef(0);
  const lockSyncUntil = useRef(0);
  const effectiveStatus = editable ? status : "active";

  const categoryOptions = useMemo(
    () => getServiceCategories(controller.services),
    [controller.services],
  );
  const visibleServices = useMemo(
    () =>
      filterServices(controller.services, {
        category: null,
        query,
        status: effectiveStatus,
      }),
    [controller.services, effectiveStatus, query],
  );
  const groups = useMemo(
    () => groupServicesByCategory(visibleServices),
    [visibleServices],
  );
  const activeGroups = useMemo(
    () => groupServicesByCategory(controller.activeServices),
    [controller.activeServices],
  );
  const showTagBar = groups.length > 1;
  const currentCategory =
    activeCategory !== null &&
    groups.some((group) => group.category === activeCategory)
      ? activeCategory
      : (groups[0]?.category ?? null);

  useEffect(() => {
    if (currentCategory === null) return;
    const left = chipLefts.current.get(currentCategory);
    if (left !== undefined) {
      chipsRef.current?.scrollTo({ animated: true, x: Math.max(0, left - 16) });
    }
  }, [currentCategory]);

  function categoryLabel(category: string) {
    return category || t("mobile.serviceUncategorized");
  }

  function openCreate() {
    setEditingService(null);
    setEditorVisible(true);
  }

  function openEdit(service: Service) {
    setEditingService(service);
    setEditorVisible(true);
  }

  async function save(draft: ServiceDraft) {
    if (editingService) {
      await controller.update(editingService.id, draft);
    } else {
      await controller.create(draft);
    }
    setEditorVisible(false);
  }

  function archive(service: Service) {
    Alert.alert(
      t("mobile.serviceArchive"),
      `${service.name}. ${t("mobile.serviceArchiveConfirm")}`,
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("mobile.serviceArchive"),
          onPress: () => {
            void controller.archive(service.id).catch(() => undefined);
          },
          style: "destructive",
        },
      ],
    );
  }

  /** Closes the action sheet first: iOS cannot show the next modal on top. */
  function chooseAction(action: () => void) {
    pendingAction.current = action;
    setActionService(null);
  }

  function runPendingAction() {
    const action = pendingAction.current;
    pendingAction.current = null;
    action?.();
  }

  function scrollToCategory(category: string) {
    const top = sectionTops.current.get(category);
    setActiveCategory(category);
    if (top === undefined) return;
    lockSyncUntil.current = Date.now() + 700;
    scrollRef.current?.scrollTo({
      animated: true,
      y: Math.max(0, sectionsTop.current + top - tagBarHeight.current - 8),
    });
  }

  function syncCategory(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (!showTagBar || Date.now() < lockSyncUntil.current) return;
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const line =
      contentOffset.y + tagBarHeight.current + 16 - sectionsTop.current;
    const atEnd =
      contentOffset.y + layoutMeasurement.height >= contentSize.height - 4;
    let next = groups[0]?.category ?? null;
    for (const group of groups) {
      const top = sectionTops.current.get(group.category);
      if (top !== undefined && top <= line) next = group.category;
    }
    if (atEnd && contentOffset.y > 0) {
      next = groups[groups.length - 1]?.category ?? next;
    }
    if (next !== activeCategory) setActiveCategory(next);
  }

  const hasFilters = Boolean(query.trim());
  const isEmptyCatalog = visibleServices.length === 0 && !hasFilters;
  const tagBarIndex = editable ? 3 : 1;

  return (
    <FullscreenModal
      closeLabel={t("common.close")}
      onClose={onClose}
      title={t("mobile.services")}
      visible={visible}
    >
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.content}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        onScroll={syncCategory}
        ref={scrollRef}
        scrollEventThrottle={32}
        stickyHeaderIndices={showTagBar ? [tagBarIndex] : undefined}
      >
        <View style={styles.searchField}>
          <MaterialCommunityIcons
            color={colors.secondaryText}
            name="magnify"
            size={22}
          />
          <TextInput
            accessibilityLabel={t("mobile.serviceSearch")}
            autoCapitalize="none"
            onChangeText={setQuery}
            placeholder={t("mobile.serviceSearch")}
            placeholderTextColor={colors.secondaryText}
            returnKeyType="search"
            style={styles.searchInput}
            value={query}
          />
          {query.length > 0 ? (
            <Pressable
              accessibilityLabel={t("mobile.serviceSearchClear")}
              accessibilityRole="button"
              onPress={() => setQuery("")}
              style={styles.clearSearch}
            >
              <MaterialCommunityIcons
                color={colors.secondaryText}
                name="close-circle"
                size={22}
              />
            </Pressable>
          ) : null}
        </View>

        {editable ? (
          <View accessibilityRole="tablist" style={styles.statusFilters}>
            {(["active", "archived"] as const).map((value) => {
              const selected = status === value;
              return (
                <Pressable
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  key={value}
                  onPress={() => {
                    setStatus(value);
                    setActiveCategory(null);
                  }}
                  style={[
                    styles.statusTab,
                    selected && styles.statusTabSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusLabel,
                      selected && styles.statusLabelSelected,
                    ]}
                  >
                    {t(
                      value === "active"
                        ? "mobile.serviceActive"
                        : "mobile.serviceArchived",
                    )}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {editable ? (
          <View style={styles.toolbar}>
            <ActionButton
              disabled={controller.isSaving}
              label={t("mobile.serviceAdd")}
              onPress={openCreate}
              style={styles.toolbarPrimary}
              variant="primary"
            />
            {status === "active" &&
            activeGroups.filter((group) => group.category).length > 1 ? (
              <Pressable
                accessibilityLabel={t("mobile.serviceCategoryOrder")}
                accessibilityRole="button"
                disabled={controller.isSaving}
                onPress={() => setOrderVisible(true)}
                style={styles.iconButton}
              >
                <MaterialCommunityIcons
                  color={colors.primaryText}
                  name="swap-vertical"
                  size={22}
                />
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {showTagBar ? (
          <View
            onLayout={(event) => {
              tagBarHeight.current = event.nativeEvent.layout.height;
            }}
            style={styles.tagBar}
          >
            <ScrollView
              accessibilityRole="tablist"
              contentContainerStyle={styles.categoryFilters}
              horizontal
              keyboardShouldPersistTaps="handled"
              ref={chipsRef}
              showsHorizontalScrollIndicator={false}
            >
              {groups.map((group) => (
                <View
                  key={group.category}
                  onLayout={(event) => {
                    chipLefts.current.set(
                      group.category,
                      event.nativeEvent.layout.x,
                    );
                  }}
                >
                  <CategoryFilter
                    label={categoryLabel(group.category)}
                    onPress={() => scrollToCategory(group.category)}
                    selected={currentCategory === group.category}
                  />
                </View>
              ))}
            </ScrollView>
          </View>
        ) : (
          <View />
        )}

        {controller.isLoading ? (
          <Text style={styles.helper}>{t("common.loading")}</Text>
        ) : visibleServices.length > 0 ? (
          <View
            onLayout={(event) => {
              sectionsTop.current = event.nativeEvent.layout.y;
            }}
            style={styles.sections}
          >
            {groups.map((group) => (
              <View
                key={group.category}
                onLayout={(event) => {
                  sectionTops.current.set(
                    group.category,
                    event.nativeEvent.layout.y,
                  );
                }}
                style={styles.section}
              >
                {groups.length > 1 || group.category ? (
                  <Text accessibilityRole="header" style={styles.sectionTitle}>
                    {categoryLabel(group.category)}
                  </Text>
                ) : null}
                <View style={styles.list}>
                  {group.services.map((service, index) => (
                    <ServiceRow
                      editable={editable}
                      isLast={index === group.services.length - 1}
                      key={service.id}
                      locale={locale}
                      onActions={setActionService}
                      onEdit={openEdit}
                      service={service}
                      t={t}
                    />
                  ))}
                </View>
              </View>
            ))}
          </View>
        ) : (
          <InfoCard>
            <Text style={styles.emptyState}>
              {isEmptyCatalog
                ? status === "archived"
                  ? t("mobile.serviceArchiveEmpty")
                  : t("mobile.serviceEmpty")
                : t("mobile.serviceSearchEmpty")}
            </Text>
            {hasFilters ? (
              <ActionButton
                label={t("mobile.serviceFiltersClear")}
                onPress={() => setQuery("")}
                style={styles.resetButton}
                variant="secondary"
              />
            ) : null}
          </InfoCard>
        )}
        {controller.error ? (
          <View>
            <Text accessibilityRole="alert" style={styles.error}>
              {t("mobile.serviceLoadFailed")}
            </Text>
            <ActionButton
              label={t("common.retry")}
              onPress={() => void controller.load()}
              style={styles.retryButton}
              variant="secondary"
            />
          </View>
        ) : null}
      </ScrollView>

      <BottomSheet
        closeLabel={t("common.close")}
        onClose={() => setActionService(null)}
        onDismissed={runPendingAction}
        title={actionService?.name ?? t("mobile.serviceActions")}
        visible={actionService !== null}
      >
        {actionService ? (
          <ServiceActions
            isSaving={controller.isSaving}
            onArchive={() => {
              const service = actionService;
              chooseAction(() => archive(service));
            }}
            onEdit={() => {
              const service = actionService;
              chooseAction(() => openEdit(service));
            }}
            onRestore={() => {
              const service = actionService;
              chooseAction(() => {
                void controller.restore(service.id).catch(() => undefined);
              });
            }}
            service={actionService}
            t={t}
          />
        ) : null}
      </BottomSheet>

      <CategoryOrderSheet
        categories={activeGroups.map((group) => group.category).filter(Boolean)}
        categoryLabel={categoryLabel}
        isSaving={controller.isSaving}
        onClose={() => setOrderVisible(false)}
        onSave={async (ordered) => {
          // Services without a category always stay last.
          const changes = planCategoryOrder(controller.activeServices, [
            ...ordered,
            "",
          ]);
          if (changes.length > 0) {
            await controller.reorder(changes).catch(() => undefined);
          }
          setOrderVisible(false);
        }}
        t={t}
        visible={isOrderVisible}
      />

      {/* Nested inside the catalog: iOS cannot present a sibling modal
            while this one is open, so the editor only appeared after closing. */}
      <ServiceEditorModal
        categories={categoryOptions}
        error={controller.error?.message ?? null}
        isSaving={controller.isSaving}
        onClose={() => setEditorVisible(false)}
        onSave={save}
        onTranslate={controller.translate}
        locale={locale}
        service={editingService}
        t={t}
        visible={isEditorVisible}
        workspaceBookingIntervalMinutes={workspaceBookingIntervalMinutes}
      />
    </FullscreenModal>
  );
}

function CategoryFilter({
  label,
  onPress,
  selected,
}: {
  readonly label: string;
  readonly onPress: () => void;
  readonly selected: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.categoryTab, selected && styles.categoryTabSelected]}
    >
      <Text
        numberOfLines={1}
        style={[styles.categoryLabel, selected && styles.categoryLabelSelected]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function ServiceRow({
  editable,
  isLast,
  locale,
  onActions,
  onEdit,
  service,
  t,
}: {
  readonly editable: boolean;
  readonly isLast: boolean;
  readonly locale: SupportedLocale;
  readonly onActions: (service: Service) => void;
  readonly onEdit: (service: Service) => void;
  readonly service: Service;
  readonly t: ServiceCatalogModalProps["t"];
}) {
  const isActive = service.is_active && !service.archived_at;
  const meta = `${formatDuration(service.duration_minutes, locale)} · ${formatCurrency(
    Number(service.price_amount),
    locale,
    service.currency.trim(),
  )}`;

  return (
    <View
      style={[
        styles.row,
        !isLast && styles.rowDivider,
        !isActive && styles.archivedRow,
      ]}
    >
      <Pressable
        accessibilityRole={editable ? "button" : undefined}
        accessibilityLabel={`${service.name}, ${meta}`}
        disabled={!editable}
        onPress={() => onEdit(service)}
        style={styles.rowMain}
      >
        <Text numberOfLines={2} style={styles.serviceName}>
          {service.name}
        </Text>
        <Text style={styles.rowMeta}>{meta}</Text>
      </Pressable>
      {editable ? (
        <Pressable
          accessibilityLabel={`${t("mobile.serviceActions")}: ${service.name}`}
          accessibilityRole="button"
          hitSlop={4}
          onPress={() => onActions(service)}
          style={styles.rowIcon}
        >
          <MaterialCommunityIcons
            color={colors.secondaryText}
            name="pencil-outline"
            size={22}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

function ServiceActions({
  isSaving,
  onArchive,
  onEdit,
  onRestore,
  service,
  t,
}: {
  readonly isSaving: boolean;
  readonly onArchive: () => void;
  readonly onEdit: () => void;
  readonly onRestore: () => void;
  readonly service: Service;
  readonly t: ServiceCatalogModalProps["t"];
}) {
  const isActive = service.is_active && !service.archived_at;
  return (
    <View style={styles.sheetBody}>
      <ActionButton
        disabled={isSaving}
        label={t("mobile.serviceEdit")}
        onPress={onEdit}
        variant="secondary"
      />
      <ActionButton
        disabled={isSaving}
        label={t(isActive ? "mobile.serviceArchive" : "mobile.serviceRestore")}
        onPress={isActive ? onArchive : onRestore}
        variant={isActive ? "destructive" : "secondary"}
      />
    </View>
  );
}

function CategoryOrderSheet({
  categories,
  categoryLabel,
  isSaving,
  onClose,
  onSave,
  t,
  visible,
}: {
  readonly categories: readonly string[];
  readonly categoryLabel: (category: string) => string;
  readonly isSaving: boolean;
  readonly onClose: () => void;
  readonly onSave: (ordered: string[]) => Promise<void>;
  readonly t: ServiceCatalogModalProps["t"];
  readonly visible: boolean;
}) {
  const [order, setOrder] = useState<string[]>([...categories]);
  const key = categories.join("\u0000");

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset on open or when the catalog changes
  useEffect(() => {
    if (visible) setOrder([...categories]);
  }, [visible, key]);

  function move(index: number, delta: -1 | 1) {
    setOrder((current) => {
      const target = index + delta;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  return (
    <BottomSheet
      closeLabel={t("common.close")}
      onClose={onClose}
      title={t("mobile.serviceCategoryOrder")}
      visible={visible}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.sheetBody}
      >
        <Text style={styles.orderHint}>
          {t("mobile.serviceCategoryOrderHint")}
        </Text>
        <View style={styles.orderList}>
          {order.map((category, index) => (
            <View
              key={category}
              style={[
                styles.orderRow,
                index < order.length - 1 && styles.rowDivider,
              ]}
            >
              <Text numberOfLines={1} style={styles.orderLabel}>
                {categoryLabel(category)}
              </Text>
              <Pressable
                accessibilityLabel={`${t("mobile.serviceCategoryMoveUp")}: ${categoryLabel(category)}`}
                accessibilityRole="button"
                disabled={index === 0}
                onPress={() => move(index, -1)}
                style={[styles.orderButton, index === 0 && styles.disabled]}
              >
                <MaterialCommunityIcons
                  color={colors.primaryText}
                  name="chevron-up"
                  size={24}
                />
              </Pressable>
              <Pressable
                accessibilityLabel={`${t("mobile.serviceCategoryMoveDown")}: ${categoryLabel(category)}`}
                accessibilityRole="button"
                disabled={index === order.length - 1}
                onPress={() => move(index, 1)}
                style={[
                  styles.orderButton,
                  index === order.length - 1 && styles.disabled,
                ]}
              >
                <MaterialCommunityIcons
                  color={colors.primaryText}
                  name="chevron-down"
                  size={24}
                />
              </Pressable>
            </View>
          ))}
        </View>
        <ActionButton
          disabled={isSaving}
          label={t("mobile.serviceCategoryOrderSave")}
          loading={isSaving}
          loadingLabel={t("common.loading")}
          onPress={() => void onSave(order)}
          variant="primary"
        />
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  archivedRow: { opacity: 0.72 },
  categoryFilters: { flexDirection: "row", gap: 8, paddingVertical: 2 },
  categoryLabel: { ...typography.label, color: colors.primaryText },
  categoryLabelSelected: { color: colors.accent, fontWeight: "700" },
  categoryTab: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 40,
    maxWidth: 200,
    paddingHorizontal: 14,
  },
  categoryTabSelected: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  clearSearch: {
    alignItems: "center",
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  content: { gap: 16, padding: 16, paddingBottom: 32 },
  disabled: { opacity: 0.3 },
  emptyState: { ...typography.body, color: colors.secondaryText },
  error: { ...typography.body, color: colors.danger },
  helper: { ...typography.body, color: colors.secondaryText },
  iconButton: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  list: {
    backgroundColor: colors.surface,
    borderRadius: radii.surface,
    overflow: "hidden",
  },
  orderButton: {
    alignItems: "center",
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  orderHint: { ...typography.caption, color: colors.secondaryText },
  orderLabel: {
    ...typography.body,
    color: colors.primaryText,
    flex: 1,
    minWidth: 0,
  },
  orderList: {
    backgroundColor: colors.surface,
    borderRadius: radii.surface,
    overflow: "hidden",
  },
  orderRow: {
    alignItems: "center",
    flexDirection: "row",
    minHeight: 52,
    paddingLeft: 16,
    paddingRight: 4,
  },
  resetButton: { marginTop: 12 },
  retryButton: { alignSelf: "flex-start", marginTop: 8 },
  row: {
    alignItems: "center",
    flexDirection: "row",
    minHeight: 60,
  },
  rowDivider: {
    borderBottomColor: colors.borderSubtle,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowIcon: {
    alignItems: "center",
    height: 48,
    justifyContent: "center",
    marginRight: 4,
    width: 48,
  },
  rowMain: {
    flex: 1,
    gap: 2,
    minWidth: 0,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 10,
  },
  rowMeta: { ...typography.caption, color: colors.secondaryText },
  searchField: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.field,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    minHeight: 52,
    paddingLeft: 16,
  },
  searchInput: {
    ...typography.input,
    color: colors.primaryText,
    flex: 1,
    height: 50,
    paddingHorizontal: 10,
    paddingVertical: 0,
    textAlignVertical: "center",
  },
  section: { gap: 8 },
  sections: { gap: 20 },
  sectionTitle: {
    ...typography.caption,
    color: colors.secondaryText,
    fontWeight: "700",
    paddingHorizontal: 4,
    textTransform: "uppercase",
  },
  serviceName: {
    ...typography.label,
    color: colors.primaryText,
    fontWeight: "600",
  },
  sheetBody: { gap: 12, padding: 16, paddingBottom: 32 },
  statusFilters: {
    alignSelf: "stretch",
    backgroundColor: colors.subtleSurface,
    borderRadius: 999,
    flexDirection: "row",
    gap: 4,
    padding: 4,
  },
  statusLabel: { ...typography.label, color: colors.secondaryText },
  statusLabelSelected: { color: colors.accent, fontWeight: "700" },
  statusTab: {
    alignItems: "center",
    borderRadius: 999,
    flex: 1,
    justifyContent: "center",
    minHeight: 40,
    paddingHorizontal: 12,
  },
  statusTabSelected: { backgroundColor: colors.surface },
  tagBar: {
    backgroundColor: colors.canvas,
    marginHorizontal: -16,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  toolbar: { alignItems: "center", flexDirection: "row", gap: 8 },
  toolbarPrimary: { flex: 1 },
});
