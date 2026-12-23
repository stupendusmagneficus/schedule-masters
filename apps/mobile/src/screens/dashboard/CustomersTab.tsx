import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import type { Database } from "@schedule-app/api";
import {
  formatAccessibleDate,
  formatCompactDate,
  formatTime,
  getIntlLocale,
} from "@schedule-app/i18n";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  type ComponentProps,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { ActionButton } from "../../components/ActionButton";
import {
  AppointmentStatusBadge,
  getAppointmentStatusLabel,
} from "../../components/AppointmentStatusBadge";
import { CustomerEditModal } from "../../components/CustomerEditModal";
import { CustomerListRow } from "../../components/CustomerListRow";
import { CustomerNoteSection } from "../../components/CustomerNoteSection";
import { CustomerRegularDiscountField } from "../../components/CustomerRegularDiscountField";
import { DashboardPageHeader } from "../../components/DashboardPageHeader";
import { InfoCard } from "../../components/InfoCard";
import { ScreenTransition } from "../../components/ScreenTransition";
import {
  formatDiscountPercent,
  getAppointmentDiscount,
} from "../../features/appointments/bookingPrice";
import type { MasterAppointment } from "../../features/appointments/manualBooking";
import { buildCustomerPhoneUrl } from "../../features/customers/customerContact";
import type { CustomerProfile } from "../../features/customers/customerDirectory";
import {
  anonymizeCustomer,
  setCustomerRegularDiscount,
} from "../../features/customers/customerDirectory";
import { updateCustomerDetails } from "../../features/customers/customerEdit";
import { updateCustomerNote } from "../../features/customers/customerNote";
import { buildCustomerSections } from "../../features/customers/customerSections";
import { useCustomerDirectory } from "../../features/customers/useCustomerDirectory";
import { spacing } from "../../theme/spacing";
import { colors, radii } from "../../theme/tokens";
import { typography } from "../../theme/typography";
import type { Workspace } from "../../types";
import { memoWhileHidden } from "./memoWhileHidden";
import type { DashboardTabProps } from "./types";

type CustomersTabProps = DashboardTabProps & {
  readonly client: SupabaseClient<Database> | null;
  readonly directoryRefreshVersion: number;
  readonly historyRefreshVersion: number;
  readonly onCreateBooking: (customer: CustomerProfile) => void;
  readonly onSelectAppointment: (appointment: MasterAppointment) => void;
  readonly workspace: Workspace;
  /** Hidden tabs skip re-renders (see memoWhileHidden). */
  readonly visible: boolean;
  /** Bumped when the open Clients tab is tapped again: scroll to the top. */
  readonly scrollToTopRequest: number;
};

function CustomersTabView({
  client,
  directoryRefreshVersion,
  historyRefreshVersion,
  locale,
  onCreateBooking,
  onSelectAppointment,
  scrollToTopRequest,
  t,
  workspace,
}: CustomersTabProps) {
  const [search, setSearch] = useState("");
  const directory = useCustomerDirectory({
    client,
    directoryRefreshVersion,
    historyRefreshVersion,
    search,
    workspaceId: workspace.id,
  });
  const selected = directory.selectedCustomer;
  const isSearching = search.trim().length > 0;
  const sections = useMemo(
    () =>
      buildCustomerSections(
        directory.customers,
        getIntlLocale(locale),
        t("mobile.customerRecent"),
        { includeRecent: !isSearching },
      ).map((section) => ({
        data: section.customers,
        key: section.key,
        title: section.title,
      })),
    [directory.customers, isSearching, locale, t],
  );
  const customerSmsUrl = selected?.phone
    ? buildCustomerPhoneUrl(selected.phone, "sms")
    : null;
  const customerCallUrl = selected?.phone
    ? buildCustomerPhoneUrl(selected.phone, "call")
    : null;
  const [isEditingCustomer, setEditingCustomer] = useState(false);
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [isDeletingCustomer, setDeletingCustomer] = useState(false);
  const [deleteCustomerError, setDeleteCustomerError] = useState(false);
  // The delete confirmation is taller than the button it replaces; its
  // buttons landed under the floating "New booking" action (pilot 16.12).
  // Scroll to the end once the card has laid out.
  const detailScrollRef = useRef<ScrollView>(null);
  const listRef =
    useRef<SectionList<CustomerProfile, (typeof sections)[number]>>(null);
  useEffect(() => {
    if (scrollToTopRequest === 0) return;
    detailScrollRef.current?.scrollTo({ animated: true, y: 0 });
    listRef.current?.getScrollResponder()?.scrollTo({ animated: true, y: 0 });
  }, [scrollToTopRequest]);
  const revealDeleteConfirmation = useRef(false);
  const [expandedVisitNotes, setExpandedVisitNotes] = useState<Set<string>>(
    () => new Set(),
  );

  async function deleteSelectedCustomer() {
    if (!client || !selected) return;
    setDeletingCustomer(true);
    setDeleteCustomerError(false);
    try {
      await anonymizeCustomer(client, workspace.id, selected.id);
      setShowDeleteConfirmation(false);
      directory.selectCustomer(null);
      await directory.reload();
    } catch {
      setDeleteCustomerError(true);
    } finally {
      setDeletingCustomer(false);
    }
  }

  // The list slides back from the left only after a card was open.
  const cardWasOpen = useRef(false);
  if (selected) {
    cardWasOpen.current = true;
    return (
      <ScreenTransition direction={1} key="card" style={styles.screen}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={styles.pageContent}
          keyboardDismissMode="interactive"
          onContentSizeChange={() => {
            if (!revealDeleteConfirmation.current) return;
            revealDeleteConfirmation.current = false;
            detailScrollRef.current?.scrollToEnd({ animated: true });
          }}
          ref={detailScrollRef}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t("common.back")}: ${t("mobile.customers")}`}
            onPress={() => {
              setShowDeleteConfirmation(false);
              setDeleteCustomerError(false);
              directory.selectCustomer(null);
            }}
            style={styles.backButton}
          >
            <MaterialCommunityIcons
              color={colors.primaryText}
              name="chevron-left"
              size={24}
            />
            <Text style={styles.backText}>{t("mobile.customers")}</Text>
          </Pressable>
          {directory.profileError ? (
            <ErrorState
              message={t("mobile.customerLoadFailed")}
              onRetry={() => void directory.reloadProfile()}
              retryLabel={t("mobile.customerRetry")}
            />
          ) : null}
          <View style={styles.customerHeading}>
            <View style={styles.header}>
              <Text style={styles.eyebrow}>{t("mobile.customers")}</Text>
              <Text accessibilityRole="header" style={styles.title}>
                {selected.name}
              </Text>
              <Text style={styles.helper}>
                {t("mobile.customerVisitCount")}: {selected.completed_visits}
              </Text>
            </View>
            {selected.phone ? (
              <View style={styles.contactActions}>
                {customerCallUrl ? (
                  <Pressable
                    accessibilityLabel={t("mobile.customerCall")}
                    accessibilityRole="button"
                    onPress={() =>
                      void Linking.openURL(customerCallUrl).catch(() =>
                        Alert.alert(t("mobile.customerContactActionFailed")),
                      )
                    }
                    style={styles.contactAction}
                  >
                    <MaterialCommunityIcons
                      color={colors.accent}
                      name="phone-outline"
                      size={22}
                    />
                  </Pressable>
                ) : null}
                {customerSmsUrl ? (
                  <Pressable
                    accessibilityLabel={t("mobile.customerSms")}
                    accessibilityRole="button"
                    onPress={() =>
                      void Linking.openURL(customerSmsUrl).catch(() =>
                        Alert.alert(t("mobile.customerContactActionFailed")),
                      )
                    }
                    style={styles.contactAction}
                  >
                    <MaterialCommunityIcons
                      color={colors.accent}
                      name="message-text-outline"
                      size={22}
                    />
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => onCreateBooking(selected)}
            style={styles.primaryButton}
          >
            <Text style={styles.primaryButtonText}>
              {t("mobile.customerBooking")}
            </Text>
          </Pressable>
          <CustomerNoteSection
            note={selected.notes}
            onSave={async (note) => {
              if (!client) return;
              await updateCustomerNote(client, workspace.id, selected.id, note);
              await Promise.all([
                directory.reloadProfile(),
                directory.reload(),
              ]);
            }}
            t={t}
          />
          <View style={styles.contactSection}>
            <View style={styles.contactHeading}>
              <Text style={styles.sectionTitle}>
                {t("mobile.customerContact")}
              </Text>
              {client ? (
                <Pressable
                  accessibilityLabel={t("mobile.customerEdit")}
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() => setEditingCustomer(true)}
                  style={({ pressed }) => [
                    styles.editButton,
                    pressed && styles.editButtonPressed,
                  ]}
                >
                  <MaterialCommunityIcons
                    color={colors.accent}
                    name="pencil-outline"
                    size={18}
                  />
                  <Text style={styles.editButtonText}>
                    {t("mobile.customerEditAction")}
                  </Text>
                </Pressable>
              ) : null}
            </View>
            {selected.phone ? (
              <Text style={styles.body}>{selected.phone}</Text>
            ) : null}
            {selected.email ? (
              <Text numberOfLines={1} style={styles.body}>
                {selected.email}
              </Text>
            ) : null}
            {!selected.phone && !selected.email ? (
              <Text style={styles.helper}>{t("mobile.customerNoContact")}</Text>
            ) : null}
            <CustomerRegularDiscountField
              onSave={async (percent) => {
                if (!client) return;
                await setCustomerRegularDiscount(
                  client,
                  workspace.id,
                  selected.id,
                  percent,
                );
                await directory.reloadProfile();
              }}
              t={t}
              value={selected.regular_discount_percent}
            />
          </View>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {t("mobile.customerHistory")}
            </Text>
            {directory.isHistoryLoading ? (
              <ActivityIndicator color={colors.accent} />
            ) : null}
          </View>
          {directory.historyError ? (
            <ErrorState
              message={t("mobile.customerLoadFailed")}
              onRetry={() => void directory.reloadHistory()}
              retryLabel={t("mobile.customerRetry")}
            />
          ) : null}
          {!directory.isHistoryLoading &&
          !directory.historyError &&
          directory.history.length === 0 ? (
            <InfoCard>
              <Text style={styles.helper}>
                {t("mobile.customerHistoryEmpty")}
              </Text>
            </InfoCard>
          ) : null}
          {directory.history.length > 0 ? (
            <View style={styles.historyList}>
              {directory.history.map((visit, index) => {
                const discount = getAppointmentDiscount(visit);
                const noteExpanded = expandedVisitNotes.has(visit.id);
                const noteCanCollapse = (visit.master_note?.length ?? 0) > 80;

                return (
                  <View
                    key={visit.id}
                    style={index > 0 ? styles.visitRowSeparated : undefined}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${formatAccessibleDate(new Date(visit.starts_at), locale, workspace.timezone)} ${visit.service_name}`}
                      onPress={() => onSelectAppointment(visit)}
                      style={styles.visitRow}
                    >
                      <View style={styles.visitHeading}>
                        <Text style={styles.visitDate}>
                          {formatCompactDate(
                            new Date(visit.starts_at),
                            locale,
                            {
                              timeZone: workspace.timezone,
                            },
                          )}
                          {" · "}
                          {formatTime(new Date(visit.starts_at), locale, {
                            hour: "numeric",
                            minute: "2-digit",
                            timeZone: workspace.timezone,
                          })}
                        </Text>
                        <AppointmentStatusBadge
                          label={getAppointmentStatusLabel(visit.status, t)}
                          status={visit.status}
                        />
                      </View>
                      <View style={styles.visitServiceRow}>
                        <Text style={[styles.body, styles.visitService]}>
                          {visit.service_name}
                        </Text>
                        <Text style={[styles.helper, styles.visitPrice]}>
                          {formatCurrency(
                            visit.price_amount,
                            visit.currency,
                            locale,
                          )}
                          {discount ? (
                            <>
                              <Text style={styles.visitOriginalPrice}>
                                {` ${formatCurrency(discount.originalAmount, visit.currency, locale)}`}
                              </Text>
                              {discount.percent
                                ? ` ${formatDiscountPercent(discount.percent, locale)}`
                                : null}
                            </>
                          ) : null}
                        </Text>
                      </View>
                    </Pressable>
                    {visit.master_note ? (
                      <View style={styles.visitNote}>
                        <Text
                          numberOfLines={noteExpanded ? undefined : 2}
                          style={styles.helper}
                        >
                          {visit.master_note}
                        </Text>
                        {noteCanCollapse ? (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t(
                              noteExpanded
                                ? "mobile.customerNoteShowLess"
                                : "mobile.customerNoteShowMore",
                            )}
                            onPress={() =>
                              setExpandedVisitNotes((current) => {
                                const next = new Set(current);
                                if (noteExpanded) next.delete(visit.id);
                                else next.add(visit.id);
                                return next;
                              })
                            }
                            style={styles.noteToggle}
                          >
                            <Text style={styles.noteToggleText}>
                              {t(
                                noteExpanded
                                  ? "mobile.customerNoteShowLess"
                                  : "mobile.customerNoteShowMore",
                              )}
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ) : null}
          {showDeleteConfirmation ? (
            <InfoCard style={styles.deleteConfirmation}>
              <Text style={styles.body}>
                {t("mobile.customerDeleteConfirm")}
              </Text>
              {deleteCustomerError ? (
                <Text accessibilityRole="alert" style={styles.error}>
                  {t("mobile.customerDeleteFailed")}
                </Text>
              ) : null}
              <View style={styles.deleteActions}>
                <ActionButton
                  disabled={isDeletingCustomer}
                  label={t("mobile.customerDeleteCancel")}
                  onPress={() => setShowDeleteConfirmation(false)}
                  size="compact"
                  variant="quiet"
                />
                <ActionButton
                  label={t("mobile.customerDeleteConfirmAction")}
                  loading={isDeletingCustomer}
                  loadingLabel={t("mobile.customerDeleteSaving")}
                  onPress={() => void deleteSelectedCustomer()}
                  size="compact"
                  variant="destructiveConfirm"
                />
              </View>
            </InfoCard>
          ) : (
            <ActionButton
              label={t("mobile.customerDelete")}
              onPress={() => {
                revealDeleteConfirmation.current = true;
                setShowDeleteConfirmation(true);
              }}
              size="compact"
              style={styles.deleteCustomerButton}
              variant="destructive"
            />
          )}
          <CustomerEditModal
            customer={{
              email: selected.email ?? "",
              name: selected.name,
              phone: selected.phone ?? "",
            }}
            onClose={() => setEditingCustomer(false)}
            onSave={async (draft) => {
              if (!client) return;
              await updateCustomerDetails(
                client,
                workspace.id,
                selected.id,
                draft,
              );
              setEditingCustomer(false);
              await Promise.all([
                directory.reloadProfile(),
                directory.reload(),
              ]);
            }}
            t={t}
            visible={isEditingCustomer}
          />
        </ScrollView>
      </ScreenTransition>
    );
  }

  const listHeader = (
    <View style={styles.listHeader}>
      <DashboardPageHeader title={t("mobile.customers")} />
      <TextInput
        accessibilityLabel={t("mobile.customerSearch")}
        onChangeText={setSearch}
        placeholder={t("mobile.customerSearch")}
        placeholderTextColor={colors.secondaryText}
        returnKeyType="search"
        style={styles.search}
        value={search}
      />
      {directory.isLoading ? (
        <View accessibilityLiveRegion="polite" style={styles.state}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.helper}>{t("common.loading")}</Text>
        </View>
      ) : null}
      {directory.error ? (
        <ErrorState
          message={t("mobile.customerLoadFailed")}
          onRetry={() => void directory.reload()}
          retryLabel={t("mobile.customerRetry")}
        />
      ) : null}
      {!directory.isLoading &&
      !directory.error &&
      directory.customers.length === 0 ? (
        <InfoCard>
          <Text style={styles.helper}>
            {directory.customers.length === 0 && !search.trim()
              ? t("mobile.customerEmpty")
              : t("mobile.customerSearchEmpty")}
          </Text>
        </InfoCard>
      ) : null}
      {directory.customers.length > 0 ? (
        <View style={styles.listTopBorder} />
      ) : null}
    </View>
  );

  // Full-width list like iOS Contacts: recent visits on top, then A–Z under
  // letter headers, so the order never looks random. Rows are virtualized.
  return (
    <ScreenTransition
      direction={cardWasOpen.current ? -1 : 0}
      key="list"
      style={styles.screen}
    >
      <SectionList
        ref={listRef}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.listContent}
        keyboardDismissMode="interactive"
        keyExtractor={(customer) => customer.id}
        ListHeaderComponent={listHeader}
        renderItem={({ index, item }) => (
          <CustomerRow
            customer={item}
            locale={locale}
            onOpen={directory.selectCustomer}
            separated={index > 0}
            t={t}
            timeZone={workspace.timezone}
          />
        )}
        renderSectionHeader={({ section }) => (
          <Text
            accessibilityRole="header"
            style={[
              styles.listSectionTitle,
              section.key === "recent" && styles.listSectionTitleRecent,
            ]}
          >
            {section.title}
          </Text>
        )}
        sections={sections}
        stickySectionHeadersEnabled={false}
      />
    </ScreenTransition>
  );
}

const CustomerRow = memo(function CustomerRow({
  customer,
  onOpen,
  ...rest
}: Omit<ComponentProps<typeof CustomerListRow>, "onOpen"> & {
  readonly onOpen: (customer: CustomerProfile) => void;
}) {
  const open = useCallback(() => onOpen(customer), [customer, onOpen]);
  return (
    <View style={styles.listRow}>
      <CustomerListRow customer={customer} onOpen={open} {...rest} />
    </View>
  );
});

function ErrorState({
  message,
  onRetry,
  retryLabel,
}: {
  message: string;
  onRetry: () => void;
  retryLabel: string;
}) {
  return (
    <InfoCard style={styles.errorState}>
      <Text accessibilityRole="alert" style={styles.error}>
        {message}
      </Text>
      <ActionButton
        label={retryLabel}
        onPress={onRetry}
        size="compact"
        style={styles.retryButton}
        variant="quiet"
      />
    </InfoCard>
  );
}

function formatCurrency(
  amount: number,
  currency: string,
  locale: DashboardTabProps["locale"],
) {
  return new Intl.NumberFormat(getIntlLocale(locale), {
    currency,
    maximumFractionDigits: 2,
    style: "currency",
  }).format(amount);
}

const styles = StyleSheet.create({
  contactHeading: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  editButton: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
    minHeight: 44,
  },
  editButtonPressed: { opacity: 0.6 },
  editButtonText: { ...typography.label, color: colors.accent },
  backButton: {
    alignItems: "center",
    alignSelf: "flex-start",
    flexDirection: "row",
    gap: 4,
    minHeight: 44,
    justifyContent: "center",
  },
  backText: {
    ...typography.label,
    color: colors.primaryText,
    fontWeight: "700",
  },
  body: { ...typography.body, color: colors.primaryText },
  customerHeading: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.control,
  },
  contactSection: { gap: 4 },
  contactActions: { flexDirection: "row", gap: 4 },
  deleteActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.control,
    justifyContent: "flex-end",
  },
  deleteConfirmation: { borderColor: colors.danger, gap: spacing.control },
  deleteCustomerButton: { alignSelf: "flex-start" },
  contactAction: {
    alignItems: "center",
    borderRadius: radii.control,
    justifyContent: "center",
    minHeight: 44,
    minWidth: 44,
  },
  listRow: { paddingHorizontal: spacing.page - 12 },
  listContent: { paddingBottom: 144 },
  listHeader: { gap: spacing.section, padding: spacing.page, paddingBottom: 0 },
  listTopBorder: {
    borderTopColor: colors.borderSubtle,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginHorizontal: -spacing.page,
  },
  pageContent: {
    gap: spacing.section,
    padding: spacing.page,
    paddingBottom: 144,
  },
  listSectionTitle: {
    ...typography.label,
    color: colors.secondaryText,
    fontWeight: "700",
    paddingBottom: 4,
    paddingHorizontal: spacing.page,
    paddingTop: 16,
  },
  listSectionTitleRecent: { color: colors.accent },
  error: { ...typography.body, color: colors.danger, marginBottom: 8 },
  eyebrow: {
    color: colors.accent,
    marginBottom: 4,
    textTransform: "uppercase",
    ...typography.eyebrow,
  },
  helper: { ...typography.body, color: colors.secondaryText },
  header: { flex: 1, gap: 2, minWidth: 0 },
  primaryButton: {
    alignItems: "center",
    backgroundColor: colors.action,
    borderRadius: radii.control,
    justifyContent: "center",
    minHeight: 48,
    paddingHorizontal: 16,
    textAlignVertical: "center",
  },
  primaryButtonText: {
    ...typography.label,
    color: colors.actionText,
    fontWeight: "700",
  },
  errorState: { alignItems: "flex-start", gap: 4 },
  retryButton: { alignSelf: "flex-start", marginLeft: -10 },
  screen: { flex: 1 },
  search: {
    ...typography.input,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.control,
    borderWidth: 1,
    color: colors.primaryText,
    minHeight: 48,
    paddingHorizontal: 16,
    textAlignVertical: "center",
  },
  sectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  sectionTitle: { ...typography.section, color: colors.primaryText },
  state: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    paddingVertical: 12,
  },
  title: { ...typography.heading, color: colors.primaryText },
  historyList: {
    borderBottomColor: colors.borderSubtle,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderSubtle,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginHorizontal: -spacing.page,
    paddingHorizontal: spacing.page,
  },
  noteToggle: {
    alignSelf: "flex-start",
    justifyContent: "center",
    minHeight: 44,
  },
  noteToggleText: {
    ...typography.label,
    color: colors.accent,
    fontWeight: "600",
  },
  visitDate: { ...typography.label, color: colors.primaryText, flexShrink: 1 },
  visitNote: { gap: 2, paddingTop: 4 },
  visitService: { flex: 1, flexShrink: 1 },
  visitHeading: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "space-between",
  },
  visitOriginalPrice: { textDecorationLine: "line-through" },
  visitPrice: { flexShrink: 0 },
  visitRow: { gap: 4, paddingVertical: 8 },
  visitRowSeparated: {
    borderTopColor: colors.borderSubtle,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
  },
  visitServiceRow: {
    alignItems: "baseline",
    flexDirection: "row",
    gap: 8,
    justifyContent: "space-between",
  },
});

export const CustomersTab = memoWhileHidden(CustomersTabView);
