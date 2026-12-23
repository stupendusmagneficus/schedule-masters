import type { Database } from "@schedule-app/api";
import {
  createTranslator,
  formatDate,
  type SupportedLocale,
} from "@schedule-app/i18n";
import type { SupabaseClient } from "@supabase/supabase-js";
import { StatusBar } from "expo-status-bar";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { AppState, Linking, ScrollView, Share, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActionFeedback } from "../components/ActionFeedback";
import { BottomNavigation } from "../components/BottomNavigation";
import { FirstStepsCard } from "../components/FirstStepsCard";
import { FloatingBookingAction } from "../components/FloatingBookingAction";
import { MoveConfirmationBar } from "../components/MoveConfirmationBar";
import { PushPrimerSheet } from "../components/PushPrimerSheet";
import { ScreenTransition } from "../components/ScreenTransition";
import { TabErrorBoundary } from "../components/TabErrorBoundary";
import { mobileEnv } from "../config/env";
import type { DemoData } from "../demo/types";
import { useCalendarMove } from "../features/appointments/useCalendarMove";
import { useBookingRequests } from "../features/bookingRequests/useBookingRequests";
import { createDayMoreBelowStore } from "../features/calendar/dayMoreBelowStore";
import { createPageScrollEvents } from "../features/calendar/pageScrollEvents";
import { useCalendarData } from "../features/calendar/useCalendarData";
import { useCalendarMonthWindow } from "../features/calendar/useCalendarMonthWindow";
import { WorkspaceLocationsProvider } from "../features/locations/WorkspaceLocationsContext";
import {
  initialTabState,
  type MobileTab,
  moveToTab,
} from "../features/navigation/tabTransition";
import type { NotificationRoute } from "../features/notifications/masterPushState";
import { useAppBadgeCount } from "../features/notifications/useAppBadgeCount";
import { useMasterPushRegistration } from "../features/notifications/useMasterPushRegistration";
import { useNotificationTaps } from "../features/notifications/useNotificationTaps";
import {
  type FirstStepId,
  getFirstSteps,
  shouldShowFirstSteps,
  shouldShowPushPrimer,
} from "../features/onboarding/firstSteps";
import { useFirstSteps } from "../features/onboarding/useFirstSteps";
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
import { analytics, analyticsEvents } from "../lib/analytics";
import { spacing } from "../theme/spacing";
import { colors } from "../theme/tokens";
import type { Service, Workspace } from "../types";
import { buildBookingUrl } from "../utils/bookingUrl";
import { CalendarTab } from "./dashboard/CalendarTab";
import { CustomersTab } from "./dashboard/CustomersTab";
import type { ManualBookingCustomer } from "./dashboard/DashboardModals";
import {
  DashboardModals,
  type DashboardModalsHandle,
} from "./dashboard/DashboardModals";
import { DayMoreBelowChip } from "./dashboard/DayMoreBelowChip";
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
  const [{ activeTab, direction: tabDirection }, setActiveTab] = useReducer(
    moveToTab,
    initialTabState,
  );
  const [financeRefreshVersion, setFinanceRefreshVersion] = useState(0);
  const [customerHistoryRefreshVersion, setCustomerHistoryRefreshVersion] =
    useState(0);
  const [customerDirectoryRefreshVersion, setCustomerDirectoryRefreshVersion] =
    useState(0);
  const [freeSlotsRefreshVersion, setFreeSlotsRefreshVersion] = useState(0);
  // The modals (and their state) live in DashboardModals, so opening one or
  // typing in it does not re-render the tabs.
  const modalsRef = useRef<DashboardModalsHandle>(null);

  // The day view scrolls the page to the next booking when it opens.
  const pageScrollRef = useRef<ScrollView>(null);
  // The tabs share one page scroll: a newly opened tab starts at its top
  // instead of at the previous tab's position.
  useLayoutEffect(() => {
    if (activeTab === "customers") return;
    pageScrollRef.current?.scrollTo({ animated: false, y: 0 });
  }, [activeTab]);
  const [customersScrollToTopRequest, setCustomersScrollToTopRequest] =
    useState(0);
  // Scroll position for the day's "more below" chip, without re-rendering
  // the dashboard on every scroll frame.
  const [pageScrollEvents] = useState(createPageScrollEvents);
  const [dayMoreBelow] = useState(createDayMoreBelowStore);
  const [feedback, setFeedback] = useState<string | null>(null);
  // A booking dragged in the week view freezes the page under the finger.
  const [isCalendarDragActive, setCalendarDragActive] = useState(false);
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
  const bumpFinance = useCallback(() => {
    workspaceReloads.markExplicit("finance");
    setFinanceRefreshVersion((version) => version + 1);
  }, []);
  // A booking dropped in the week view moves at once; a taken time waits
  // for the master's confirmation in the bar above the navigation.
  const onCalendarMoveFailed = useCallback(
    () => setFeedback(t("mobile.rescheduleBookingFailed")),
    [t],
  );
  const onCalendarMoved = useCallback(async () => {
    analytics.track(analyticsEvents.appointmentRescheduled);
    bumpFinance();
    await Promise.all([calendar.reload(), bookingRequests.reload()]);
    setFeedback(t("mobile.bookingRescheduled"));
  }, [bookingRequests.reload, bumpFinance, calendar.reload, t]);
  const calendarMove = useCalendarMove({
    client,
    onFailed: onCalendarMoveFailed,
    onMoved: onCalendarMoved,
    workspaceId: workspace.id,
  });
  const showMoveConfirmation =
    (calendarMove.move?.phase === "conflict" ||
      calendarMove.move?.phase === "forcing") &&
    activeTab === "calendar" &&
    calendar.view === "week";
  const cancelCalendarMove = calendarMove.cancel;
  useEffect(() => {
    if (activeTab !== "calendar" || calendar.view !== "week") {
      cancelCalendarMove();
    }
  }, [activeTab, calendar.view, cancelCalendarMove]);
  const bumpCustomerHistory = useCallback(() => {
    workspaceReloads.markExplicit("customerHistory");
    setCustomerHistoryRefreshVersion((version) => version + 1);
  }, []);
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
    const hadOpenModal = modalsRef.current?.closeAll() ?? false;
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
    setTimeout(
      () => modalsRef.current?.openBookingRequests(),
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
    // Like every iOS tab bar: tapping the tab that is already open scrolls
    // its screen back to the top instead of doing nothing.
    if (tab === activeTab) {
      if (tab === "customers") {
        setCustomersScrollToTopRequest((request) => request + 1);
      } else {
        pageScrollRef.current?.scrollTo({ animated: true, y: 0 });
      }
      return;
    }
    if (tab === "today") calendar.goToTodayDay();
    setActiveTab(tab);
  }

  const bookingUrl = buildBookingUrl(mobileEnv.bookingWebUrl, workspace.slug);

  const firstSteps = useFirstSteps(workspace.id, !demoData);
  const firstStepsList = getFirstSteps({
    hasSharedLink: firstSteps.state?.hasSharedLink ?? false,
    publicAddress: workspace.publicAddress,
    pushStatus: masterPush.status,
    serviceCount: bookingServices.length,
  });
  const showFirstSteps =
    firstSteps.state !== null &&
    shouldShowFirstSteps(firstStepsList, firstSteps.state.dismissed);
  const showPushPrimer =
    firstSteps.state !== null &&
    shouldShowPushPrimer(
      masterPush.status,
      firstSteps.state.pushPrimerDismissedAt,
      new Date(),
    );

  async function shareBookingLink() {
    try {
      const result = await Share.share({ message: bookingUrl });
      if (result.action !== Share.dismissedAction) firstSteps.markLinkShared();
    } catch {
      // The share sheet failed to open; the step stays open.
    }
  }

  function openFirstStep(id: FirstStepId) {
    if (id === "shareLink") void shareBookingLink();
    else if (id === "notifications") void masterPush.enable();
    else changeTab("profile");
  }
  // Today is memoized: hand it the same card element until the steps change.
  const openFirstStepRef = useRef(openFirstStep);
  openFirstStepRef.current = openFirstStep;
  const firstStepsKey = firstStepsList
    .map((step) => `${step.id}:${step.done}`)
    .join(",");
  const dismissFirstSteps = firstSteps.dismiss;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key stands for the steps
  const firstStepsCard = useMemo(
    () =>
      showFirstSteps ? (
        <FirstStepsCard
          onDismiss={dismissFirstSteps}
          onStepPress={(id) => openFirstStepRef.current(id)}
          steps={firstStepsList}
          t={t}
        />
      ) : null,
    [dismissFirstSteps, firstStepsKey, showFirstSteps, t],
  );

  const openAppointment = useCallback(
    (appointment: Parameters<DashboardModalsHandle["openAppointment"]>[0]) =>
      modalsRef.current?.openAppointment(appointment),
    [],
  );
  const openNewBookingNotice = useCallback(
    () => modalsRef.current?.openNewBookingNotice(),
    [],
  );
  const openBookingRequests = useCallback(
    () => modalsRef.current?.openBookingRequests(),
    [],
  );
  const openWaitingList = useCallback(
    () => modalsRef.current?.openWaitingList(),
    [],
  );
  const openFreeSlots = useCallback(
    () => modalsRef.current?.openFreeSlots(),
    [],
  );
  const calendarRef = useRef(calendar);
  calendarRef.current = calendar;
  const retryAppointments = useCallback(
    () => void calendarRef.current.reload(),
    [],
  );
  const createBookingForCustomer = useCallback(
    (customer: ManualBookingCustomer) =>
      modalsRef.current?.openManualBooking({ customer }),
    [],
  );
  const bookingRequestCount = bookingRequests.error
    ? null
    : bookingRequests.requests.length;
  const waitingListCount =
    (waitingList.error && !waitingList.hasData) ||
    (waitingList.isLoading && waitingList.entries.length === 0)
      ? null
      : waitingList.entries.filter((entry) => entry.status === "active").length;
  const defaultCurrency = bookingServices[0]?.currency ?? "CZK";
  // Tabs mount on their first visit and stay mounted, so coming back is
  // instant; Finances and Customers keep their state while hidden.
  const visitedTabs = useRef(new Set<MobileTab>(["today"]));
  visitedTabs.current.add(activeTab);
  const openNewBooking = () =>
    client ? modalsRef.current?.openManualBooking() : openNewBookingNotice();

  return (
    <WorkspaceLocationsProvider
      client={demoData ? null : client}
      workspaceId={workspace.id}
    >
      <SafeAreaView edges={["top"]} style={styles.screen}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          keyboardDismissMode="interactive"
          ref={pageScrollRef}
          style={activeTab === "customers" && styles.hidden}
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
          scrollEnabled={!isFullscreenMonthCalendar && !isCalendarDragActive}
        >
          {activeTab === "today" && (
            <ScreenTransition direction={tabDirection}>
              <TabErrorBoundary tab="today" {...tabCrashCopy}>
                <TodayTab
                  locale={locale}
                  demoData={demoData}
                  masterAppointments={calendar.appointments}
                  appointmentsError={calendar.error}
                  appointmentsLoading={calendar.isLoading}
                  appointmentsRefreshing={calendar.isRefreshing}
                  bookingRequestCount={bookingRequestCount}
                  bookingRequestsError={Boolean(bookingRequests.error)}
                  bookingRequestsLoading={bookingRequests.isLoading}
                  waitingListCount={waitingListCount}
                  waitingListError={Boolean(waitingList.error)}
                  waitingListLoading={waitingList.isLoading}
                  defaultCurrency={defaultCurrency}
                  onGoToToday={calendar.goToTodayDay}
                  onNextDay={calendar.goToNext}
                  onPreviousDay={calendar.goToPrevious}
                  onRetryAppointments={retryAppointments}
                  onOpenBookingRequests={openBookingRequests}
                  onOpenWaitingList={openWaitingList}
                  hasActiveServices={bookingServices.length > 0}
                  onOpenFreeSlots={openFreeSlots}
                  onSelectAppointment={client ? openAppointment : undefined}
                  selectedDate={calendar.selectedDate}
                  t={t}
                  topCard={firstStepsCard}
                  workspace={workspace}
                />
              </TabErrorBoundary>
            </ScreenTransition>
          )}
          {activeTab === "calendar" && (
            <ScreenTransition
              direction={tabDirection}
              style={isFullscreenMonthCalendar && styles.calendarMonthPane}
            >
              <TabErrorBoundary tab="calendar" {...tabCrashCopy}>
                <CalendarTab
                  calendar={calendar}
                  onDayMoreBelowChange={dayMoreBelow.set}
                  onDragActiveChange={setCalendarDragActive}
                  pageScrollEvents={pageScrollEvents}
                  pageScrollRef={pageScrollRef}
                  monthWindow={calendarMonthWindow}
                  client={client}
                  demoData={demoData}
                  locale={locale}
                  onSelectAppointment={client ? openAppointment : undefined}
                  onMoveAppointment={client ? calendarMove.start : undefined}
                  pendingMove={
                    calendarMove.move
                      ? {
                          appointmentId: calendarMove.move.appointment.id,
                          startsAt: calendarMove.move.startsAt,
                        }
                      : null
                  }
                  onFeedback={setFeedback}
                  onWorkspaceSaved={onWorkspaceSaved}
                  onSelectTime={(date, startsAt) =>
                    client
                      ? modalsRef.current?.openManualBooking({ date, startsAt })
                      : openNewBookingNotice()
                  }
                  t={t}
                  workspace={workspace}
                />
              </TabErrorBoundary>
            </ScreenTransition>
          )}
          {visitedTabs.current.has("finances") && (
            <ScreenTransition
              direction={tabDirection}
              visible={activeTab === "finances"}
            >
              <TabErrorBoundary tab="finances" {...tabCrashCopy}>
                <FinancesTab
                  client={client}
                  defaultCurrency={defaultCurrency}
                  demoData={demoData}
                  locale={locale}
                  refreshVersion={financeRefreshVersion}
                  t={t}
                  visible={activeTab === "finances"}
                  workspace={workspace}
                />
              </TabErrorBoundary>
            </ScreenTransition>
          )}
          {activeTab === "profile" && (
            <ScreenTransition direction={tabDirection}>
              <TabErrorBoundary tab="profile" {...tabCrashCopy}>
                <ProfileTab
                  isSigningOut={isSigningOut}
                  client={client}
                  canManageWorkspace={canManageWorkspace}
                  canManageServices={canManageServices}
                  locale={locale}
                  onLocaleChange={onLocaleChange}
                  onOpenBookingLink={() => void Linking.openURL(bookingUrl)}
                  onLinkShared={firstSteps.markLinkShared}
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
            </ScreenTransition>
          )}
        </ScrollView>
        {visitedTabs.current.has("customers") && (
          // The client list is virtualized, so it scrolls on its own instead of
          // inside the page ScrollView.
          <ScreenTransition
            direction={tabDirection}
            style={styles.customersPane}
            visible={activeTab === "customers"}
          >
            <TabErrorBoundary tab="customers" {...tabCrashCopy}>
              <CustomersTab
                client={client}
                directoryRefreshVersion={customerDirectoryRefreshVersion}
                historyRefreshVersion={customerHistoryRefreshVersion}
                locale={locale}
                onCreateBooking={createBookingForCustomer}
                onSelectAppointment={openAppointment}
                scrollToTopRequest={customersScrollToTopRequest}
                t={t}
                visible={activeTab === "customers"}
                workspace={workspace}
              />
            </TabErrorBoundary>
          </ScreenTransition>
        )}
        <ActionFeedback message={feedback} onDismiss={dismissFeedback} />
        <DayMoreBelowChip
          pageScrollRef={pageScrollRef}
          store={dayMoreBelow}
          t={t}
          visible={activeTab === "calendar" && calendar.view === "day"}
        />
        {calendarMove.move && showMoveConfirmation ? (
          <MoveConfirmationBar
            cancelLabel={t("common.cancel")}
            confirmLabel={t("mobile.moveAnyway")}
            isSaving={calendarMove.move.phase === "forcing"}
            message={t(
              calendarMove.move.reason === "payment"
                ? "mobile.movePaidPrompt"
                : "mobile.moveConflictPrompt",
            ).replace(
              "{time}",
              formatDate(new Date(calendarMove.move.startsAt), locale, {
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
                month: "short",
                timeZone: workspace.timezone,
                weekday: "short",
              }),
            )}
            onCancel={calendarMove.cancel}
            onConfirm={calendarMove.confirm}
          />
        ) : (
          <FloatingBookingAction
            label={t("mobile.newBooking")}
            onPress={openNewBooking}
          />
        )}
        <SafeAreaView edges={["bottom"]} style={styles.bottomSafeArea}>
          <BottomNavigation
            activeTab={activeTab}
            badges={{
              today: bookingRequests.error
                ? 0
                : bookingRequests.requests.length,
            }}
            labels={navigationLabels}
            onTabChange={changeTab}
          />
        </SafeAreaView>
        <DashboardModals
          bookingRequests={bookingRequests}
          bookingServices={bookingServices}
          bookingUrl={bookingUrl}
          calendar={calendar}
          client={client}
          demoData={demoData}
          freeSlotsRefreshVersion={freeSlotsRefreshVersion}
          locale={locale}
          onCustomerHistoryChanged={bumpCustomerHistory}
          onFeedback={setFeedback}
          onFinanceChanged={bumpFinance}
          ref={modalsRef}
          t={t}
          waitingList={waitingList}
          workspace={workspace}
        />
        <PushPrimerSheet
          onEnable={() => {
            firstSteps.dismissPushPrimer();
            void masterPush.enable();
          }}
          onLater={firstSteps.dismissPushPrimer}
          t={t}
          visible={showPushPrimer}
        />
        <StatusBar style="auto" />
      </SafeAreaView>
    </WorkspaceLocationsProvider>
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
  calendarMonthPane: { flex: 1, minHeight: 0 },
  customersPane: { flex: 1 },
  hidden: { display: "none" },
  monthCalendarContent: {
    flex: 1,
    gap: 0,
    padding: spacing.page,
    paddingBottom: 88,
  },
  screen: { backgroundColor: colors.canvas, flex: 1 },
});
