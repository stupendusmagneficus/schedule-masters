import type { Database } from "@schedule-app/api";
import { createTranslator, type SupportedLocale } from "@schedule-app/i18n";
import type { SupabaseClient } from "@supabase/supabase-js";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Linking, ScrollView, Share, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActionFeedback } from "../components/ActionFeedback";
import { AppointmentDetailsModal } from "../components/AppointmentDetailsModal";
import { BookingRequestsModal } from "../components/BookingRequestsModal";
import {
  BottomNavigation,
  type MobileTab,
} from "../components/BottomNavigation";
import { FloatingBookingAction } from "../components/FloatingBookingAction";
import { FreeSlotsModal } from "../components/FreeSlotsModal";
import { ManualBookingModal } from "../components/ManualBookingModal";
import { MoreBelowChip } from "../components/MoreBelowChip";
import { NewBookingNotice } from "../components/NewBookingNotice";
import { RescheduleAppointmentModal } from "../components/RescheduleAppointmentModal";
import { TabErrorBoundary } from "../components/TabErrorBoundary";
import { WaitingListMatchesModal } from "../components/WaitingListMatchesModal";
import { WaitingListModal } from "../components/WaitingListModal";
import { mobileEnv } from "../config/env";
import type { DemoData } from "../demo/types";
import {
  type AppointmentStatus,
  cancelMasterAppointmentSeriesFuture,
  listMasterFutureSeriesAppointments,
  type MasterAppointment,
  setMasterAppointmentNote,
  setMasterAppointmentPaidAmount,
  setMasterAppointmentStatus,
} from "../features/appointments/manualBooking";
import { formatDateInTimeZone } from "../features/availability/personalBlocks";
import { useBookingRequests } from "../features/bookingRequests/useBookingRequests";
import type { DayTimelineBelow } from "../features/calendar/dayTimelineBelow";
import { createPageScrollEvents } from "../features/calendar/pageScrollEvents";
import { useCalendarData } from "../features/calendar/useCalendarData";
import { useCalendarMonthWindow } from "../features/calendar/useCalendarMonthWindow";
import { buildCustomerPhoneUrl } from "../features/customers/customerContact";
import type { CustomerProfile } from "../features/customers/customerDirectory";
import { useCustomerPhone } from "../features/customers/useCustomerPhone";
import { AppointmentEmailStatusPanel } from "../features/notifications/AppointmentEmailStatusPanel";
import {
  createCustomerAppointmentLink,
  recordCustomerLinkShare,
} from "../features/notifications/customerAppointmentLink";
import type { NotificationRoute } from "../features/notifications/masterPushState";
import { useAppBadgeCount } from "../features/notifications/useAppBadgeCount";
import { useMasterPushRegistration } from "../features/notifications/useMasterPushRegistration";
import { useNotificationTaps } from "../features/notifications/useNotificationTaps";
import {
  setWorkspaceReloadHandler,
  workspaceReloads,
} from "../features/realtime/reloadCoalescer";
import {
  subscribeToWorkspaceDataChanges,
  type WorkspaceDataResource,
} from "../features/realtime/workspaceChanges";
import { useServiceCatalog } from "../features/services/useServiceCatalog";
import { useWaitingList } from "../features/waitingList/useWaitingList";
import {
  listMasterWaitingListMatches,
  type MasterWaitingListMatch,
  moveBookingRequestToWaitingList,
  setMasterWaitingListEntryStatus,
} from "../features/waitingList/waitingList";
import { analytics, analyticsEvents } from "../lib/analytics";
import { spacing } from "../theme/spacing";
import { colors } from "../theme/tokens";
import type { Service, Workspace } from "../types";
import {
  buildAppointmentManagementUrl,
  buildBookingUrl,
} from "../utils/bookingUrl";
import { CalendarTab } from "./dashboard/CalendarTab";
import { CustomersTab } from "./dashboard/CustomersTab";
import { FinancesTab } from "./dashboard/FinancesTab";
import { ProfileTab } from "./dashboard/ProfileTab";
import { TodayTab } from "./dashboard/TodayTab";

type DashboardScreenProps = {
  readonly client: SupabaseClient<Database> | null;
  readonly isSigningOut: boolean;
  readonly locale: SupportedLocale;
  readonly onLocaleChange: (locale: SupportedLocale) => void;
  readonly onSignOut: () => void;
  readonly signOutFailed: boolean;
  readonly demoData?: DemoData;
  readonly canManageServices: boolean;
  readonly canManageWorkspace: boolean;
  readonly onWorkspaceSaved: () => void;
  readonly services: readonly Service[];
  readonly workspace: Workspace;
};

export function DashboardScreen({
  client,
  isSigningOut,
  locale,
  onLocaleChange,
  onSignOut,
  signOutFailed,
  demoData,
  canManageServices,
  canManageWorkspace,
  onWorkspaceSaved,
  services,
  workspace,
}: DashboardScreenProps) {
  const [activeTab, setActiveTab] = useState<MobileTab>("today");
  const [financeRefreshVersion, setFinanceRefreshVersion] = useState(0);
  const [customerHistoryRefreshVersion, setCustomerHistoryRefreshVersion] =
    useState(0);
  const [customerDirectoryRefreshVersion, setCustomerDirectoryRefreshVersion] =
    useState(0);
  const [freeSlotsRefreshVersion, setFreeSlotsRefreshVersion] = useState(0);
  const [isNewBookingNoticeVisible, setNewBookingNoticeVisible] =
    useState(false);
  const [isFreeSlotsVisible, setFreeSlotsVisible] = useState(false);
  const [isBookingRequestsVisible, setBookingRequestsVisible] = useState(false);
  const [isWaitingListVisible, setWaitingListVisible] = useState(false);
  const [waitingListMatchesVisible, setWaitingListMatchesVisible] =
    useState(false);
  const [waitingListMatches, setWaitingListMatches] = useState<
    MasterWaitingListMatch[]
  >([]);
  const [waitingListMatchesLoading, setWaitingListMatchesLoading] =
    useState(false);
  const [waitingListMatchesError, setWaitingListMatchesError] = useState(false);
  const [waitingListMatchTargetId, setWaitingListMatchTargetId] = useState<
    string | null
  >(null);
  const [selectedWaitingListMatch, setSelectedWaitingListMatch] =
    useState<MasterWaitingListMatch | null>(null);
  const [manualBookingServiceId, setManualBookingServiceId] = useState<
    string | null
  >(null);
  const [manualBookingCustomer, setManualBookingCustomer] = useState<
    | (Pick<CustomerProfile, "email" | "name" | "phone"> & {
        id: string | null;
      })
    | null
  >(null);
  const [pendingBooking, setPendingBooking] = useState<{
    date: string;
    serviceId: string;
    startsAt: string;
  } | null>(null);
  const [isManualBookingVisible, setManualBookingVisible] = useState(false);
  // The day view scrolls the page to the next booking when it opens.
  const pageScrollRef = useRef<ScrollView>(null);
  // Scroll position for the day's "more below" chip, without re-rendering
  // the dashboard on every scroll frame.
  const [pageScrollEvents] = useState(createPageScrollEvents);
  const [dayMoreBelow, setDayMoreBelow] = useState<DayTimelineBelow | null>(
    null,
  );
  // iOS cannot present the booking modal while the matches modal is closing.
  const afterMatchesDismissed = useRef<(() => void) | null>(null);
  const [selectedAppointment, setSelectedAppointment] =
    useState<MasterAppointment | null>(null);
  // The details modal keeps its last appointment while it slides away, so a
  // close does not remount it; it remounts (fresh state) on every open.
  const [shownAppointment, setShownAppointment] =
    useState<MasterAppointment | null>(null);
  const [detailsOpenCount, setDetailsOpenCount] = useState(0);
  const [openedAppointmentId, setOpenedAppointmentId] = useState<string | null>(
    null,
  );
  const selectedAppointmentId = selectedAppointment?.id ?? null;
  if (selectedAppointmentId !== openedAppointmentId) {
    setOpenedAppointmentId(selectedAppointmentId);
    if (selectedAppointmentId) setDetailsOpenCount((count) => count + 1);
  }
  if (selectedAppointment && selectedAppointment !== shownAppointment) {
    setShownAppointment(selectedAppointment);
  }
  // iOS cannot present the matches modal while details or requests close.
  const afterDetailsDismissed = useRef<(() => void) | null>(null);
  const afterRequestsDismissed = useRef<(() => void) | null>(null);
  const [rescheduleTarget, setRescheduleTarget] =
    useState<MasterAppointment | null>(null);
  const [manualBookingDate, setManualBookingDate] = useState<string | null>(
    null,
  );
  const [manualBookingStartAt, setManualBookingStartAt] = useState<
    string | null
  >(null);
  const [isUpdatingAppointment, setUpdatingAppointment] = useState(false);
  const [appointmentActionError, setAppointmentActionError] = useState(false);
  const [bookingRequestActionError, setBookingRequestActionError] =
    useState(false);
  const [savingRequestId, setSavingRequestId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const dismissFeedback = useCallback(() => setFeedback(null), []);
  const t = useMemo(() => createTranslator(locale), [locale]);
  const calendar = useCalendarData({
    client,
    timezone: workspace.timezone,
    workspaceId: workspace.id,
  });
  const calendarMonthWindow = useCalendarMonthWindow({
    client,
    enabled: activeTab === "calendar" && calendar.view === "month",
    selectedDate: calendar.selectedDate,
    timezone: workspace.timezone,
    workspaceId: workspace.id,
  });
  const bookingRequests = useBookingRequests({
    client,
    enabled: activeTab === "today" && !demoData,
    workspaceId: workspace.id,
  });
  const masterPush = useMasterPushRegistration({
    client,
    enabled: !demoData,
  });
  // Unknown until this workspace's requests have loaded (the list only loads on
  // the Today tab) or after an error, so the badge is not reset by a blank list.
  useAppBadgeCount(
    demoData || !bookingRequests.hasLoaded || bookingRequests.error
      ? null
      : bookingRequests.requests.length,
  );
  const waitingList = useWaitingList({
    client,
    enabled: activeTab === "today" && !demoData,
    workspaceId: workspace.id,
  });
  const isFullscreenMonthCalendar =
    activeTab === "calendar" && calendar.view === "month";
  const customerPhone = useCustomerPhone({
    client,
    customerId: selectedAppointment?.customer_id ?? null,
    workspaceId: workspace.id,
  });
  const serviceCatalog = useServiceCatalog({
    client,
    initialServices: demoData ? [demoData.primaryService] : services,
    workspaceId: workspace.id,
  });
  const bookingServices = useMemo(
    () =>
      demoData ? [demoData.primaryService] : serviceCatalog.activeServices,
    [demoData, serviceCatalog.activeServices],
  );
  const realtimeReloadRef = useRef<
    (resources: readonly WorkspaceDataResource[]) => void
  >(() => {});
  // Explicit (user-initiated) reloads are recorded so the Realtime echo of the
  // same write does not trigger a second load of the same resource.
  const bumpFinance = () => {
    workspaceReloads.markExplicit("finance");
    setFinanceRefreshVersion((version) => version + 1);
  };
  const bumpCustomerHistory = () => {
    workspaceReloads.markExplicit("customerHistory");
    setCustomerHistoryRefreshVersion((version) => version + 1);
  };
  realtimeReloadRef.current = (resources) => {
    if (resources.includes("calendar")) {
      void calendar.reload();
    }
    if (resources.includes("bookingRequests")) {
      void bookingRequests.reload();
    }
    if (resources.includes("finance")) {
      setFinanceRefreshVersion((version) => version + 1);
    }
    if (resources.includes("customerDirectory")) {
      setCustomerDirectoryRefreshVersion((version) => version + 1);
    }
    if (resources.includes("customerHistory")) {
      setCustomerHistoryRefreshVersion((version) => version + 1);
    }
    if (resources.includes("freeSlots")) {
      setFreeSlotsRefreshVersion((version) => version + 1);
    }
    if (resources.includes("services")) {
      void serviceCatalog.load();
    }
  };

  useEffect(() => {
    if (!client || demoData) return;
    setWorkspaceReloadHandler((resources) =>
      realtimeReloadRef.current(resources),
    );
    const unsubscribe = subscribeToWorkspaceDataChanges(
      client,
      workspace.id,
      (resources) => workspaceReloads.notify(resources),
    );
    return () => {
      unsubscribe();
      workspaceReloads.cancel();
    };
  }, [client, demoData, workspace.id]);

  useEffect(() => {
    if (!client || demoData) return;
    let wasActive = AppState.currentState === "active";
    const subscription = AppState.addEventListener("change", (nextState) => {
      const resumed = nextState === "active" && !wasActive;
      wasActive = nextState === "active";
      if (!resumed) return;

      const resources: WorkspaceDataResource[] = [];
      if (activeTab === "finances") resources.push("finance");
      if (activeTab === "customers") {
        resources.push("customerDirectory", "customerHistory");
      }
      if (activeTab === "profile") resources.push("services");
      realtimeReloadRef.current(resources);
    });
    return () => subscription.remove();
  }, [activeTab, client, demoData]);
  // A tapped push lands on the Today tab (where pending requests and the day's
  // appointments are), or on the calendar Day view for a close-day push. Open sheets are closed first and the requests modal
  // is presented only after their dismissal, because iOS cannot present a modal
  // while another one is still closing.
  function openNotificationRoute(route: NotificationRoute) {
    if (!client || demoData) return;
    const hadOpenModal =
      isFreeSlotsVisible ||
      isWaitingListVisible ||
      waitingListMatchesVisible ||
      isManualBookingVisible ||
      isNewBookingNoticeVisible ||
      Boolean(selectedAppointment) ||
      Boolean(rescheduleTarget);
    setFreeSlotsVisible(false);
    setWaitingListVisible(false);
    setWaitingListMatchesVisible(false);
    setManualBookingVisible(false);
    setNewBookingNoticeVisible(false);
    setSelectedAppointment(null);
    setRescheduleTarget(null);
    if (route.kind === "day") {
      // "Close the day": the calendar Day view on the date from the push.
      setActiveTab("calendar");
      calendar.goToDay(route.date);
      void bookingRequests.reload();
      return;
    }
    setActiveTab("today");
    calendar.goToTodayDay();
    void calendar.reload();
    void bookingRequests.reload();
    if (route.kind !== "bookingRequests") return;
    setTimeout(
      () => {
        setBookingRequestActionError(false);
        setBookingRequestsVisible(true);
      },
      hadOpenModal ? 700 : 0,
    );
  }
  useNotificationTaps(openNotificationRoute);

  const navigationLabels = {
    calendar: t("mobile.calendar"),
    customers: t("mobile.customers"),
    finances: t("mobile.finances"),
    profile: t("mobile.profile"),
    today: t("mobile.today"),
  };

  const tabCrashCopy = {
    description: t("crash.tabDescription"),
    retryLabel: t("common.retry"),
    title: t("crash.tabTitle"),
  };

  function changeTab(tab: MobileTab) {
    if (tab === "today") calendar.goToTodayDay();
    setActiveTab(tab);
  }

  const bookingUrl = buildBookingUrl(mobileEnv.bookingWebUrl, workspace.slug);

  async function updateAppointmentStatus(status: AppointmentStatus) {
    if (!client || !selectedAppointment) return;

    setUpdatingAppointment(true);
    setAppointmentActionError(false);
    try {
      await setMasterAppointmentStatus(client, selectedAppointment.id, status);
      bumpFinance();
      await Promise.all([calendar.reload(), bookingRequests.reload()]);
      if (status === "completed") {
        setSelectedAppointment({ ...selectedAppointment, status });
      } else if (
        status === "cancelled_by_master" ||
        status === "cancelled_by_customer"
      ) {
        afterDetailsDismissed.current = prepareWaitingListMatches(
          selectedAppointment.id,
          t("mobile.appointmentStatusUpdated"),
        );
        setSelectedAppointment(null);
      } else {
        setSelectedAppointment(null);
        setFeedback(t("mobile.appointmentStatusUpdated"));
      }
    } catch {
      setAppointmentActionError(true);
    } finally {
      setUpdatingAppointment(false);
    }
  }

  async function finishReschedule() {
    analytics.track(analyticsEvents.appointmentRescheduled);
    setRescheduleTarget(null);
    setSelectedAppointment(null);
    bumpFinance();
    await Promise.all([calendar.reload(), bookingRequests.reload()]);
    setFeedback(t("mobile.bookingRescheduled"));
  }

  // After a cancellation the freed time is offered to the waiting list, but
  // only when someone matches: an empty "no matches" screen is one more thing
  // to close (pilot feedback 13.12, item 1). The lookup starts right away so
  // it is usually done by the time the previous screen has closed.
  function prepareWaitingListMatches(
    cancelledAppointmentId: string,
    noMatchesFeedback: string,
  ): () => void {
    const pending = client
      ? listMasterWaitingListMatches(
          client,
          workspace.id,
          cancelledAppointmentId,
        ).catch(() => null)
      : Promise.resolve(null);
    return () =>
      void pending.then((matches) => {
        if (!matches || matches.length === 0) {
          setFeedback(noMatchesFeedback);
          return;
        }
        setWaitingListMatchTargetId(cancelledAppointmentId);
        setWaitingListMatches(matches);
        setWaitingListMatchesError(false);
        setWaitingListMatchesLoading(false);
        setWaitingListMatchesVisible(true);
      });
  }

  async function loadWaitingListMatches(cancelledAppointmentId: string) {
    if (!client) return;
    setWaitingListMatchTargetId(cancelledAppointmentId);
    setWaitingListMatchesLoading(true);
    setWaitingListMatchesError(false);
    setWaitingListMatchesVisible(true);
    try {
      setWaitingListMatches(
        await listMasterWaitingListMatches(
          client,
          workspace.id,
          cancelledAppointmentId,
        ),
      );
    } catch {
      setWaitingListMatchesError(true);
      setWaitingListMatches([]);
    } finally {
      setWaitingListMatchesLoading(false);
    }
  }

  async function respondToBookingRequest(
    appointmentId: string,
    status: AppointmentStatus,
  ): Promise<boolean> {
    if (!client) return false;
    setSavingRequestId(appointmentId);
    setBookingRequestActionError(false);
    try {
      const result = await setMasterAppointmentStatus(
        client,
        appointmentId,
        status,
      );
      bumpFinance();
      const remainingRequests = bookingRequests.requests.filter(
        (request) => request.id !== appointmentId,
      ).length;
      await Promise.all([calendar.reload(), bookingRequests.reload()]);
      const feedbackMessage =
        result.notificationStatus === "not_configured"
          ? t("mobile.bookingRequestEmailNotConfigured")
          : t(
              status === "confirmed"
                ? "mobile.bookingRequestConfirmed"
                : "mobile.bookingRequestDeclined",
            );
      const declined =
        status === "cancelled_by_master" || status === "cancelled_by_customer";
      if (declined) {
        // The list closes so the waiting list can be offered the freed time;
        // with no matches only the confirmation toast is shown.
        afterRequestsDismissed.current = prepareWaitingListMatches(
          appointmentId,
          feedbackMessage,
        );
        setBookingRequestsVisible(false);
      } else {
        // Nothing left to decide: close the list instead of leaving the
        // master on an empty screen.
        if (remainingRequests === 0) setBookingRequestsVisible(false);
        setFeedback(feedbackMessage);
      }
      return true;
    } catch {
      setBookingRequestActionError(true);
      await bookingRequests.reload();
      return false;
    } finally {
      setSavingRequestId(null);
    }
  }

  async function moveBookingRequestIntoWaitingList(
    appointmentId: string,
  ): Promise<boolean> {
    if (!client) return false;
    setSavingRequestId(appointmentId);
    setBookingRequestActionError(false);
    try {
      await moveBookingRequestToWaitingList(
        client,
        workspace.id,
        appointmentId,
      );
      await Promise.all([bookingRequests.reload(), waitingList.reload()]);
      setFeedback(t("mobile.bookingRequestMovedToWaitingList"));
      return true;
    } catch {
      setBookingRequestActionError(true);
      await bookingRequests.reload();
      return false;
    } finally {
      setSavingRequestId(null);
    }
  }

  async function saveAppointmentPayment(amount: number): Promise<boolean> {
    if (!client || !selectedAppointment) return false;
    setUpdatingAppointment(true);
    setAppointmentActionError(false);
    try {
      await setMasterAppointmentPaidAmount(
        client,
        selectedAppointment.id,
        amount,
      );
      bumpFinance();
      await calendar.reload();
      setSelectedAppointment(null);
      setFeedback(t("mobile.paymentSaved"));
      return true;
    } catch {
      return false;
    } finally {
      setUpdatingAppointment(false);
    }
  }

  async function saveAppointmentNote(note: string): Promise<boolean> {
    if (!client || !selectedAppointment) return false;
    setUpdatingAppointment(true);
    try {
      const masterNote = await setMasterAppointmentNote(
        client,
        workspace.id,
        selectedAppointment.id,
        note,
      );
      setSelectedAppointment({
        ...selectedAppointment,
        master_note: masterNote,
      });
      bumpCustomerHistory();
      // The note is saved; refreshing the calendar (a whole month window when
      // the month view is open) must not hold the "Note saved" confirmation.
      void calendar.reload();
      return true;
    } catch {
      return false;
    } finally {
      setUpdatingAppointment(false);
    }
  }

  async function cancelFutureSeriesAppointments(): Promise<boolean> {
    if (!client || !selectedAppointment?.appointment_series_id) return false;
    setUpdatingAppointment(true);
    try {
      const cancelledCount = await cancelMasterAppointmentSeriesFuture(
        client,
        workspace.id,
        selectedAppointment.id,
      );
      await calendar.reload();
      setSelectedAppointment(null);
      setFeedback(`${t("mobile.recurringCancelled")} (${cancelledCount})`);
      return true;
    } catch {
      return false;
    } finally {
      setUpdatingAppointment(false);
    }
  }

  async function loadFutureSeriesAppointments() {
    if (!client || !selectedAppointment) return [];
    return listMasterFutureSeriesAppointments(
      client,
      workspace.id,
      selectedAppointment.id,
    );
  }

  async function openCustomerPhoneAction(action: "call" | "sms") {
    const url = customerPhone.phone
      ? buildCustomerPhoneUrl(customerPhone.phone, action)
      : null;
    if (!url) return;
    try {
      await Linking.openURL(url);
    } catch {
      setFeedback(t("mobile.customerContactActionFailed"));
    }
  }

  async function shareAppointmentLink(consentConfirmed: boolean) {
    if (!client || !selectedAppointment) return false;

    setUpdatingAppointment(true);
    try {
      const { token } = await createCustomerAppointmentLink(
        client,
        selectedAppointment.id,
        consentConfirmed,
      );
      const url = buildAppointmentManagementUrl(mobileEnv.bookingWebUrl, token);
      try {
        await Share.share({
          message: url,
          title: t("mobile.shareAppointment"),
          url,
        });
      } catch {
        await recordCustomerLinkShare(
          client,
          selectedAppointment.id,
          "share_sheet_failed",
        );
        return false;
      }
      try {
        await recordCustomerLinkShare(
          client,
          selectedAppointment.id,
          "share_sheet_opened",
        );
      } catch {
        // The sheet result is not delivery confirmation, so keep the truthful UI state.
      }
      return true;
    } catch {
      return false;
    } finally {
      setUpdatingAppointment(false);
    }
  }

  function openManualBooking(
    date?: string,
    startsAt?: string,
    serviceId?: string,
  ) {
    setManualBookingDate(date ?? null);
    setManualBookingStartAt(startsAt ?? null);
    setManualBookingServiceId(serviceId ?? null);
    setManualBookingVisible(true);
  }

  // Runs after the free-slots modal is fully gone: iOS cannot present the
  // booking modal while another modal is still being dismissed.
  function openPendingBooking() {
    if (!pendingBooking) return;
    setManualBookingDate(pendingBooking.date);
    setManualBookingStartAt(pendingBooking.startsAt);
    setManualBookingServiceId(pendingBooking.serviceId);
    setManualBookingVisible(true);
    setPendingBooking(null);
  }

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="interactive"
        ref={pageScrollRef}
        onLayout={(event) =>
          pageScrollEvents.emit({
            viewportHeight: event.nativeEvent.layout.height,
          })
        }
        onScroll={(event) =>
          pageScrollEvents.emit({
            offsetY: event.nativeEvent.contentOffset.y,
            viewportHeight: event.nativeEvent.layoutMeasurement.height,
          })
        }
        scrollEventThrottle={100}
        contentContainerStyle={[
          styles.content,
          isFullscreenMonthCalendar && styles.monthCalendarContent,
        ]}
        scrollEnabled={!isFullscreenMonthCalendar}
      >
        {activeTab === "today" && (
          <TabErrorBoundary tab="today" {...tabCrashCopy}>
            <TodayTab
              locale={locale}
              demoData={demoData}
              masterAppointments={calendar.appointments}
              appointmentsError={calendar.error}
              appointmentsLoading={calendar.isLoading}
              appointmentsRefreshing={calendar.isRefreshing}
              bookingRequestCount={
                bookingRequests.error ? null : bookingRequests.requests.length
              }
              bookingRequestsError={Boolean(bookingRequests.error)}
              bookingRequestsLoading={bookingRequests.isLoading}
              waitingListCount={
                (waitingList.error && !waitingList.hasData) ||
                (waitingList.isLoading && waitingList.entries.length === 0)
                  ? null
                  : waitingList.entries.filter(
                      (entry) => entry.status === "active",
                    ).length
              }
              waitingListError={Boolean(waitingList.error)}
              waitingListLoading={waitingList.isLoading}
              defaultCurrency={bookingServices[0]?.currency ?? "CZK"}
              onGoToToday={calendar.goToTodayDay}
              onNextDay={calendar.goToNext}
              onPreviousDay={calendar.goToPrevious}
              onRetryAppointments={() => void calendar.reload()}
              onOpenBookingRequests={() => {
                setBookingRequestActionError(false);
                setBookingRequestsVisible(true);
              }}
              onOpenWaitingList={() => {
                setWaitingListVisible(true);
              }}
              hasActiveServices={bookingServices.length > 0}
              onOpenFreeSlots={() => setFreeSlotsVisible(true)}
              onSelectAppointment={client ? setSelectedAppointment : undefined}
              selectedDate={calendar.selectedDate}
              t={t}
              workspace={workspace}
            />
          </TabErrorBoundary>
        )}
        {activeTab === "calendar" && (
          <TabErrorBoundary tab="calendar" {...tabCrashCopy}>
            <CalendarTab
              calendar={calendar}
              onDayMoreBelowChange={setDayMoreBelow}
              pageScrollEvents={pageScrollEvents}
              pageScrollRef={pageScrollRef}
              monthWindow={calendarMonthWindow}
              client={client}
              demoData={demoData}
              locale={locale}
              onSelectAppointment={client ? setSelectedAppointment : undefined}
              onFeedback={setFeedback}
              onWorkspaceSaved={onWorkspaceSaved}
              onSelectTime={(date, startsAt) =>
                client
                  ? openManualBooking(date, startsAt)
                  : setNewBookingNoticeVisible(true)
              }
              t={t}
              workspace={workspace}
            />
          </TabErrorBoundary>
        )}
        <TabErrorBoundary tab="finances" {...tabCrashCopy}>
          <FinancesTab
            client={client}
            defaultCurrency={bookingServices[0]?.currency ?? "CZK"}
            demoData={demoData}
            locale={locale}
            refreshVersion={financeRefreshVersion}
            t={t}
            visible={activeTab === "finances"}
            workspace={workspace}
          />
        </TabErrorBoundary>
        <TabErrorBoundary tab="customers" {...tabCrashCopy}>
          <CustomersTab
            client={client}
            directoryRefreshVersion={customerDirectoryRefreshVersion}
            historyRefreshVersion={customerHistoryRefreshVersion}
            locale={locale}
            onCreateBooking={(customer) => {
              setManualBookingCustomer(customer);
              openManualBooking();
            }}
            onSelectAppointment={setSelectedAppointment}
            t={t}
            visible={activeTab === "customers"}
            workspace={workspace}
          />
        </TabErrorBoundary>
        {activeTab === "profile" && (
          <TabErrorBoundary tab="profile" {...tabCrashCopy}>
            <ProfileTab
              isSigningOut={isSigningOut}
              client={client}
              canManageWorkspace={canManageWorkspace}
              canManageServices={canManageServices}
              locale={locale}
              onLocaleChange={onLocaleChange}
              onOpenBookingLink={() => void Linking.openURL(bookingUrl)}
              notificationsState={masterPush.rowState}
              onEnableNotifications={() => void masterPush.enable()}
              onSignOut={onSignOut}
              onWorkspaceSaved={onWorkspaceSaved}
              signOutFailed={signOutFailed}
              serviceCatalog={serviceCatalog}
              t={t}
              bookingUrl={bookingUrl}
              workspace={workspace}
            />
          </TabErrorBoundary>
        )}
      </ScrollView>
      <ActionFeedback message={feedback} onDismiss={dismissFeedback} />
      {activeTab === "calendar" && calendar.view === "day" && dayMoreBelow ? (
        <MoreBelowChip
          label={t("mobile.calendarMoreBelow").replace(
            "{count}",
            String(dayMoreBelow.count),
          )}
          onPress={() =>
            pageScrollRef.current?.scrollTo({
              animated: true,
              y: Math.max(0, dayMoreBelow.nextTop - 96),
            })
          }
        />
      ) : null}
      <FloatingBookingAction
        label={t("mobile.newBooking")}
        onPress={() =>
          client ? openManualBooking() : setNewBookingNoticeVisible(true)
        }
      />
      <SafeAreaView edges={["bottom"]} style={styles.bottomSafeArea}>
        <BottomNavigation
          activeTab={activeTab}
          badges={{
            today: bookingRequests.error ? 0 : bookingRequests.requests.length,
          }}
          labels={navigationLabels}
          onTabChange={changeTab}
        />
      </SafeAreaView>
      <NewBookingNotice
        closeLabel={t("mobile.newBookingNoticeClose")}
        description={t("mobile.newBookingNoticeDescription")}
        onClose={() => setNewBookingNoticeVisible(false)}
        title={t("mobile.newBookingNoticeTitle")}
        visible={isNewBookingNoticeVisible}
      />
      <FreeSlotsModal
        bookingUrl={bookingUrl}
        client={client}
        demoData={demoData}
        refreshVersion={freeSlotsRefreshVersion}
        initialDate={calendar.selectedDate}
        locale={locale}
        onBook={(serviceId, date, startsAt) => {
          setFreeSlotsVisible(false);
          if (client) setPendingBooking({ date, serviceId, startsAt });
          else setNewBookingNoticeVisible(true);
        }}
        onClose={() => setFreeSlotsVisible(false)}
        onDismissed={openPendingBooking}
        services={bookingServices}
        t={t}
        visible={isFreeSlotsVisible}
        workspace={workspace}
      />
      {client ? (
        <ManualBookingModal
          client={client}
          initialDate={
            manualBookingDate ??
            formatDateInTimeZone(new Date(), workspace.timezone)
          }
          initialStartsAt={manualBookingStartAt ?? undefined}
          initialServiceId={manualBookingServiceId ?? undefined}
          initialCustomer={manualBookingCustomer ?? undefined}
          locale={locale}
          onClose={() => {
            setManualBookingVisible(false);
            setManualBookingDate(null);
            setManualBookingStartAt(null);
            setManualBookingServiceId(null);
            setManualBookingCustomer(null);
            setSelectedWaitingListMatch(null);
          }}
          onCreated={async (appointmentId) => {
            bumpFinance();
            await calendar.reload();
            let waitlistStatusSaved = true;
            if (selectedWaitingListMatch) {
              try {
                await setMasterWaitingListEntryStatus(
                  client,
                  workspace.id,
                  selectedWaitingListMatch.id,
                  "booked",
                  appointmentId,
                );
                await waitingList.reload();
              } catch {
                waitlistStatusSaved = false;
              }
              setSelectedWaitingListMatch(null);
            }
            setFeedback(
              waitlistStatusSaved
                ? t("mobile.manualBookingCreated")
                : t("mobile.waitingListBookingPartialFailure"),
            );
            analytics.track(analyticsEvents.appointmentCreated, {
              source: "master_created",
            });
          }}
          services={bookingServices}
          t={t}
          visible={isManualBookingVisible}
          workspace={workspace}
        />
      ) : null}
      {client && rescheduleTarget ? (
        <RescheduleAppointmentModal
          appointment={rescheduleTarget}
          client={client}
          key={rescheduleTarget.id}
          locale={locale}
          onClose={() => setRescheduleTarget(null)}
          onRescheduled={finishReschedule}
          t={t}
          timezone={workspace.timezone}
          visible
          workspaceId={workspace.id}
        />
      ) : null}
      <AppointmentDetailsModal
        emailStatus={
          client && selectedAppointment ? (
            <AppointmentEmailStatusPanel
              key={`${selectedAppointment.id}:${selectedAppointment.status}`}
              client={client}
              workspaceId={workspace.id}
              appointmentId={selectedAppointment.id}
              t={t}
            />
          ) : undefined
        }
        key={detailsOpenCount}
        appointment={selectedAppointment ?? shownAppointment}
        error={appointmentActionError ? t("mobile.statusUpdateFailed") : null}
        isSaving={isUpdatingAppointment}
        locale={locale}
        onClose={() => {
          if (!isUpdatingAppointment) {
            setSelectedAppointment(null);
            setAppointmentActionError(false);
          }
        }}
        onDismissed={() => {
          const next = afterDetailsDismissed.current;
          afterDetailsDismissed.current = null;
          next?.();
        }}
        onStatusChange={updateAppointmentStatus}
        onPaymentSave={saveAppointmentPayment}
        onNoteSave={saveAppointmentNote}
        onCancelFutureSeries={cancelFutureSeriesAppointments}
        onLoadFutureSeriesAppointments={loadFutureSeriesAppointments}
        onReschedule={
          client && selectedAppointment
            ? () => setRescheduleTarget(selectedAppointment)
            : undefined
        }
        customerPhone={customerPhone.phone}
        customerContactLoading={customerPhone.isLoading}
        customerContactError={customerPhone.error}
        onRetryCustomerContact={customerPhone.retry}
        onCallCustomer={() => void openCustomerPhoneAction("call")}
        onTextCustomer={() => void openCustomerPhoneAction("sms")}
        onShare={client ? shareAppointmentLink : undefined}
        t={t}
        timezone={workspace.timezone}
        visible={Boolean(selectedAppointment)}
      />
      <BookingRequestsModal
        actionError={
          bookingRequestActionError
            ? t("mobile.bookingRequestActionFailed")
            : null
        }
        error={bookingRequests.error}
        isLoading={bookingRequests.isLoading}
        locale={locale}
        onClose={() => setBookingRequestsVisible(false)}
        onDismissed={() => {
          const next = afterRequestsDismissed.current;
          afterRequestsDismissed.current = null;
          next?.();
        }}
        onMoveToWaitingList={moveBookingRequestIntoWaitingList}
        onRespond={respondToBookingRequest}
        onRetry={() => void bookingRequests.reload()}
        requests={bookingRequests.requests}
        savingRequestId={savingRequestId}
        t={t}
        timezone={workspace.timezone}
        visible={isBookingRequestsVisible}
      />
      {client ? (
        <WaitingListModal
          client={client}
          defaultDate={formatDateInTimeZone(new Date(), workspace.timezone)}
          entries={waitingList.entries}
          error={waitingList.error}
          hasData={waitingList.hasData}
          isLoading={waitingList.isLoading}
          locale={locale}
          onClose={() => setWaitingListVisible(false)}
          onReload={() => void waitingList.reload()}
          onSaved={waitingList.reload}
          services={bookingServices}
          t={t}
          visible={isWaitingListVisible}
          workspaceId={workspace.id}
        />
      ) : null}
      <WaitingListMatchesModal
        error={waitingListMatchesError}
        isLoading={waitingListMatchesLoading}
        locale={locale}
        matches={waitingListMatches}
        onBook={(match) => {
          setSelectedWaitingListMatch(match);
          setManualBookingCustomer({
            email: match.customer_email,
            id: match.customer_id,
            name: match.customer_name,
            phone: match.customer_phone,
          });
          afterMatchesDismissed.current = () =>
            openManualBooking(
              match.desired_date,
              match.starts_at,
              match.service_id,
            );
          setWaitingListMatchesVisible(false);
        }}
        onClose={() => setWaitingListMatchesVisible(false)}
        onDismissed={() => {
          const next = afterMatchesDismissed.current;
          afterMatchesDismissed.current = null;
          next?.();
        }}
        onRetry={() =>
          waitingListMatchTargetId
            ? void loadWaitingListMatches(waitingListMatchTargetId)
            : undefined
        }
        saving={isUpdatingAppointment}
        t={t}
        timezone={workspace.timezone}
        visible={waitingListMatchesVisible}
      />
      <StatusBar style="auto" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bottomSafeArea: {
    backgroundColor: colors.canvas,
    paddingHorizontal: spacing.page,
    paddingTop: spacing.compact,
  },
  // Clears the floating New booking action (gap + 44pt button) above the bottom navigation.
  content: { gap: spacing.section, padding: spacing.page, paddingBottom: 144 },
  monthCalendarContent: {
    flex: 1,
    gap: 0,
    padding: spacing.page,
    paddingBottom: 88,
  },
  screen: { backgroundColor: colors.canvas, flex: 1 },
});
