import type { Database } from "@schedule-app/api";
import { createTranslator, type SupportedLocale } from "@schedule-app/i18n";
import type { SupabaseClient } from "@supabase/supabase-js";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Linking, ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActionFeedback } from "../components/ActionFeedback";
import {
  BottomNavigation,
  type MobileTab,
} from "../components/BottomNavigation";
import { FloatingBookingAction } from "../components/FloatingBookingAction";
import { MoreBelowChip } from "../components/MoreBelowChip";
import { TabErrorBoundary } from "../components/TabErrorBoundary";
import { mobileEnv } from "../config/env";
import type { DemoData } from "../demo/types";
import type { DayTimelineBelow } from "../features/calendar/dayTimelineBelow";
import { createPageScrollEvents } from "../features/calendar/pageScrollEvents";
import { useBookingRequests } from "../features/bookingRequests/useBookingRequests";
import { useCalendarData } from "../features/calendar/useCalendarData";
import { useCalendarMonthWindow } from "../features/calendar/useCalendarMonthWindow";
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
import { spacing } from "../theme/spacing";
import { colors } from "../theme/tokens";
import type { Service, Workspace } from "../types";
import { buildBookingUrl } from "../utils/bookingUrl";
import { CalendarTab } from "./dashboard/CalendarTab";
import { CustomersTab } from "./dashboard/CustomersTab";
import {
  DashboardModals,
  type DashboardModalsHandle,
} from "./dashboard/DashboardModals";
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
  // The modals (and their state) live in DashboardModals, so opening one or
  // typing in it does not re-render the tabs.
  const modalsRef = useRef<DashboardModalsHandle>(null);

  // The day view scrolls the page to the next booking when it opens.
  const pageScrollRef = useRef<ScrollView>(null);
  // Scroll position for the day's "more below" chip, without re-rendering
  // the dashboard on every scroll frame.
  const [pageScrollEvents] = useState(createPageScrollEvents);
  const [dayMoreBelow, setDayMoreBelow] = useState<DayTimelineBelow | null>(
    null,
  );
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
    if (tab === "today") calendar.goToTodayDay();
    setActiveTab(tab);
  }

  const bookingUrl = buildBookingUrl(mobileEnv.bookingWebUrl, workspace.slug);

  const openAppointment = useCallback(
    (appointment: Parameters<DashboardModalsHandle["openAppointment"]>[0]) =>
      modalsRef.current?.openAppointment(appointment),
    [],
  );
  const openNewBookingNotice = useCallback(
    () => modalsRef.current?.openNewBookingNotice(),
    [],
  );
  const openNewBooking = () =>
    client ? modalsRef.current?.openManualBooking() : openNewBookingNotice();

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
              onOpenBookingRequests={() =>
                modalsRef.current?.openBookingRequests()
              }
              onOpenWaitingList={() => modalsRef.current?.openWaitingList()}
              hasActiveServices={bookingServices.length > 0}
              onOpenFreeSlots={() => modalsRef.current?.openFreeSlots()}
              onSelectAppointment={client ? openAppointment : undefined}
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
              onSelectAppointment={client ? openAppointment : undefined}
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
            onCreateBooking={(customer) =>
              modalsRef.current?.openManualBooking({ customer })
            }
            onSelectAppointment={openAppointment}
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
        onPress={openNewBooking}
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
