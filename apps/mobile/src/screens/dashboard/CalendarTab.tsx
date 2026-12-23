import type { Database } from "@schedule-app/api";
import {
  formatAccessibleDate,
  formatDate,
  formatTime,
} from "@schedule-app/i18n";
import type { SupabaseClient } from "@supabase/supabase-js";
import { type RefObject, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  type ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ActionButton } from "../../components/ActionButton";
import { AvailabilityDateOverrideModal } from "../../components/AvailabilityDateOverrideModal";
import { BulkAvailabilityOverrideModal } from "../../components/BulkAvailabilityOverrideModal";
import {
  CalendarSlotActionModal,
  type CalendarTimeOption,
} from "../../components/CalendarSlotActionModal";
import { DashboardPageHeader } from "../../components/DashboardPageHeader";
import { PersonalBlockModal } from "../../components/PersonalBlockModal";
import { WeeklyAvailabilityModal } from "../../components/WeeklyAvailabilityModal";
import type { DemoData } from "../../demo/types";
import { isCustomerlessAppointment } from "../../features/appointments/customerlessAppointment";
import type { MasterAppointment } from "../../features/appointments/manualBooking";
import {
  type AvailabilityDateSelectionSnapshot,
  type AvailabilityOverrideDraft,
  findAvailabilityConflicts,
  getEffectiveAvailability,
  summarizeAvailabilityDateSnapshots,
} from "../../features/availability/dateOverrides";
import type { PersonalBlockDraft } from "../../features/availability/personalBlocks";
import {
  createDefaultPersonalBlockDraft,
  formatDateInTimeZone,
  getPersonalBlockDraft,
  getPersonalBlockDraftForSlot,
} from "../../features/availability/personalBlocks";
import type { CalendarView } from "../../features/calendar/calendar";
import { getTodayCalendarDate } from "../../features/calendar/calendar";
import { getCalendarTimeOptions } from "../../features/calendar/calendarTimeOptions";
import {
  buildDayTimeline,
  buildDemoDayTimeline,
  getDayTimelineSlotStart,
} from "../../features/calendar/dayTimeline";
import type { DayTimelineBelow } from "../../features/calendar/dayTimelineBelow";
import { buildDemoMonthCalendar } from "../../features/calendar/demoMonthCalendar";
import {
  buildMonthCalendar,
  type MonthCalendarDay,
} from "../../features/calendar/monthCalendar";
import type { PageScrollEvents } from "../../features/calendar/pageScrollEvents";
import {
  type CalendarDataController,
  getAccessibleCalendarLabel,
  getCalendarDateLabel,
  getCalendarWeekLabel,
} from "../../features/calendar/useCalendarData";
import type { useCalendarMonthWindow } from "../../features/calendar/useCalendarMonthWindow";
import {
  getCancelledAppointmentsForDate,
  getVisibleCalendarAppointments,
} from "../../features/calendar/visibleAppointments";
import {
  buildDemoWeekCalendar,
  buildWeekCalendar,
} from "../../features/calendar/weekCalendar";
import { spacing } from "../../theme/spacing";
import { colors, radii } from "../../theme/tokens";
import { typography } from "../../theme/typography";
import type { Workspace } from "../../types";
import { CalendarPeriodNavigation } from "./CalendarPeriodNavigation";
import { CancelledAppointmentsModal } from "./CancelledAppointmentsModal";
import { CancelledAppointmentsRow } from "./CancelledAppointmentsRow";
import { DayTimeline } from "./DayTimeline";
import { MonthCalendar } from "./MonthCalendar";
import { MonthDayCard, type MonthDayCardBooking } from "./MonthDayCard";
import type { DashboardTabProps } from "./types";
import { WeekCalendar, type WeekPendingMove } from "./WeekCalendar";

type CalendarTabProps = DashboardTabProps & {
  readonly calendar: CalendarDataController;
  readonly monthWindow: ReturnType<typeof useCalendarMonthWindow>;
  readonly client: SupabaseClient<Database> | null;
  readonly demoData?: DemoData;
  readonly onSelectAppointment?: (appointment: MasterAppointment) => void;
  /** A booking dragged in the week view to a new start time. */
  readonly onMoveAppointment?: (
    appointment: MasterAppointment,
    startsAt: string,
  ) => void;
  /** A dropped booking still being saved or waiting for confirmation. */
  readonly pendingMove?: WeekPendingMove | null;
  readonly onSelectTime?: (date: string, startsAt: string) => void;
  readonly onFeedback: (message: string) => void;
  readonly onWorkspaceSaved: () => void;
  readonly onDayMoreBelowChange?: (below: DayTimelineBelow | null) => void;
  /** A week-view booking drag started or ended; the page stops scrolling. */
  readonly onDragActiveChange?: (active: boolean) => void;
  readonly pageScrollEvents?: PageScrollEvents;
  readonly pageScrollRef?: RefObject<ScrollView | null>;
  readonly workspace: Workspace;
};

export function CalendarTab({
  calendar,
  monthWindow,
  client,
  demoData,
  locale,
  onMoveAppointment,
  onSelectAppointment,
  onSelectTime,
  onFeedback,
  onWorkspaceSaved,
  onDayMoreBelowChange,
  onDragActiveChange,
  pageScrollEvents,
  pageScrollRef,
  pendingMove,
  t,
  workspace,
}: CalendarTabProps) {
  const [isBlockModalVisible, setBlockModalVisible] = useState(false);
  const [blockDraft, setBlockDraft] = useState(() =>
    createDefaultPersonalBlockDraft(calendar.selectedDate),
  );
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [isDaySettingsVisible, setDaySettingsVisible] = useState(false);
  const [isCancelledVisible, setCancelledVisible] = useState(false);
  // Details open only after the cancelled list modal is gone (iOS).
  const afterCancelledDismissed = useRef<(() => void) | null>(null);
  // Opened only after the day settings modal is gone (iOS cannot stack them).
  const afterDaySettingsDismissed = useRef<(() => void) | null>(null);
  const [isDateSelectionMode, setDateSelectionMode] = useState(false);
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [selectedDateSnapshots, setSelectedDateSnapshots] = useState<
    Record<string, AvailabilityDateSelectionSnapshot>
  >({});
  const [bulkMode, setBulkMode] = useState<"close" | "configure" | null>(null);
  const [isWeeklyAvailabilityVisible, setWeeklyAvailabilityVisible] =
    useState(false);
  const [processedDates, setProcessedDates] = useState<string[]>([]);
  const [slotAction, setSlotAction] = useState<{
    readonly date: string;
    readonly rowMinute: number;
    readonly startsAt: string;
    readonly timeOptions: readonly string[];
  } | null>(null);
  const openSlotAction = (date: string, minute: number, endMinute: number) => {
    const timeOptions = getCalendarTimeOptions({
      date,
      endMinute,
      minute,
      timezone: workspace.timezone,
    });
    const startsAt =
      timeOptions[0] ??
      getDayTimelineSlotStart(date, minute, workspace.timezone);
    setSlotAction({
      date,
      rowMinute: minute,
      startsAt,
      timeOptions: timeOptions.length ? timeOptions : [startsAt],
    });
  };
  const openBlockEditor = (
    initialDraft: PersonalBlockDraft,
    blockId: string | null = null,
  ) => {
    setBlockDraft(initialDraft);
    setEditingBlockId(blockId);
    setBlockModalVisible(true);
  };
  const openMonthPicker = () => {
    calendar.setView("month");
  };
  // Leaving the month ends any multi-day selection.
  const leaveMonth = (view: Exclude<CalendarView, "month">) => {
    if (calendar.view === "month") {
      setDateSelectionMode(false);
      setSelectedDates([]);
      setSelectedDateSnapshots({});
      setProcessedDates([]);
      setBulkMode(null);
    }
    calendar.setView(view);
  };
  const dateLabel =
    calendar.view === "week"
      ? getCalendarWeekLabel(calendar.selectedDate, locale, workspace.timezone)
      : getCalendarDateLabel(calendar.selectedDate, locale, workspace.timezone);
  // Cancelled records never enter the grids; they live in their own list.
  const visibleAppointments = useMemo(
    () => getVisibleCalendarAppointments(calendar.appointments),
    [calendar.appointments],
  );
  const timeline = demoData
    ? buildDemoDayTimeline(demoData.appointments)
    : buildDayTimeline({
        appointments: visibleAppointments,
        availabilityRules: workspace.availabilityRules,
        blocks: calendar.blocks,
        dateOverrides: calendar.dateOverrides,
        selectedDate: calendar.selectedDate,
        timezone: workspace.timezone,
      });
  const effectiveAvailability = getEffectiveAvailability(
    calendar.selectedDate,
    workspace.availabilityRules,
    calendar.dateOverrides,
  );
  const selectedDayOfWeek =
    new Date(`${calendar.selectedDate}T00:00:00.000Z`).getUTCDay() || 7;
  const selectedDayRule = workspace.availabilityRules.find(
    (rule) => rule.dayOfWeek === selectedDayOfWeek,
  );
  const dayStartTime =
    effectiveAvailability.startLocalTime ??
    selectedDayRule?.startLocalTime ??
    "09:00";
  const dayEndTime =
    effectiveAvailability.endLocalTime ??
    selectedDayRule?.endLocalTime ??
    "17:00";
  const selectedDayAppointments = visibleAppointments.filter(
    (appointment) =>
      formatDateInTimeZone(
        new Date(appointment.starts_at),
        workspace.timezone,
      ) === calendar.selectedDate,
  );
  const week = demoData
    ? buildDemoWeekCalendar(
        demoData.appointments,
        calendar.selectedDate,
        workspace.timezone,
      )
    : buildWeekCalendar({
        appointments: visibleAppointments,
        availabilityRules: workspace.availabilityRules,
        blocks: calendar.blocks,
        dateOverrides: calendar.dateOverrides,
        selectedDate: calendar.selectedDate,
        timezone: workspace.timezone,
      });
  const todayDate = getTodayCalendarDate(workspace.timezone);
  const navigationDisabled = !client && !demoData;
  const calendarLoadFailed = calendar.loadFailed && !demoData;
  // Configuring a day before its bookings load would hide the closure warning.
  const calendarUnavailable =
    calendarLoadFailed || (calendar.isLoading && !demoData);
  const allMonthAppointments = useMemo(
    () =>
      monthWindow.entries.flatMap((entry) => entry.data?.appointments ?? []),
    [monthWindow.entries],
  );
  const monthAppointments = useMemo(
    () => getVisibleCalendarAppointments(allMonthAppointments),
    [allMonthAppointments],
  );
  const cancelledAppointments = useMemo(
    () =>
      demoData
        ? []
        : getCancelledAppointmentsForDate(
            calendar.view === "month"
              ? allMonthAppointments
              : calendar.appointments,
            calendar.selectedDate,
            workspace.timezone,
          ),
    [
      allMonthAppointments,
      calendar.appointments,
      calendar.selectedDate,
      calendar.view,
      demoData,
      workspace.timezone,
    ],
  );
  const monthBlocks = useMemo(
    () => monthWindow.entries.flatMap((entry) => entry.data?.blocks ?? []),
    [monthWindow.entries],
  );
  const monthOverrides = useMemo(
    () =>
      monthWindow.entries.flatMap((entry) => entry.data?.dateOverrides ?? []),
    [monthWindow.entries],
  );
  const selectionSummary = useMemo(
    () =>
      summarizeAvailabilityDateSnapshots(Object.values(selectedDateSnapshots)),
    [selectedDateSnapshots],
  );
  const bulkActionDates =
    bulkMode === "close" ? selectionSummary.openDates : selectedDates;
  const appointmentsByDate = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(selectedDateSnapshots).map(([date, snapshot]) => [
          date,
          snapshot.appointments,
        ]),
      ),
    [selectedDateSnapshots],
  );
  // Memoized so month grids re-render only when their own data changes;
  // selecting days in the month view must feel instant.
  const monthItems = useMemo(
    () =>
      monthWindow.entries.map((entry) => {
        const days: MonthCalendarDay[] = demoData
          ? buildDemoMonthCalendar(
              demoData.appointments,
              `${entry.month}-15`,
              calendar.selectedDate,
              todayDate,
            )
          : buildMonthCalendar({
              appointments: monthAppointments,
              availabilityRules: workspace.availabilityRules,
              blocks: monthBlocks,
              dateOverrides: monthOverrides,
              monthDate: `${entry.month}-15`,
              selectedDate: calendar.selectedDate,
              timezone: workspace.timezone,
              todayDate,
            });
        return { ...entry, days };
      }),
    [
      calendar.selectedDate,
      demoData,
      monthAppointments,
      monthBlocks,
      monthOverrides,
      monthWindow.entries,
      todayDate,
      workspace.availabilityRules,
      workspace.timezone,
    ],
  );
  // The selected day's card under the month grid, from the month's data
  // (the day range itself is not loaded while the month is shown).
  const monthDay = useMemo(() => {
    if (calendar.view !== "month") return null;
    const dayTimeline = demoData
      ? buildDemoDayTimeline(demoData.appointments)
      : buildDayTimeline({
          appointments: monthAppointments,
          availabilityRules: workspace.availabilityRules,
          blocks: monthBlocks,
          dateOverrides: monthOverrides,
          selectedDate: calendar.selectedDate,
          timezone: workspace.timezone,
        });
    const bookings: MonthDayCardBooking[] = dayTimeline.events
      .filter((event) => event.kind === "appointment")
      .sort((left, right) => left.startMinute - right.startMinute)
      .map((event) => ({
        id: event.id,
        subtitle:
          event.appointment && isCustomerlessAppointment(event.appointment)
            ? t("mobile.bookingWithoutCustomer")
            : event.subtitle,
        time: formatMinuteOfDay(event.startMinute),
        title: event.title,
      }));
    const availability = getEffectiveAvailability(
      calendar.selectedDate,
      workspace.availabilityRules,
      monthOverrides,
    );
    const hoursLabel =
      availability.isClosed ||
      !availability.startLocalTime ||
      !availability.endLocalTime
        ? t("mobile.calendarClosed")
        : `${t("mobile.workingHours")} ${availability.startLocalTime.slice(0, 5)}–${availability.endLocalTime.slice(0, 5)}`;
    return { bookings, hoursLabel };
  }, [
    calendar.selectedDate,
    calendar.view,
    demoData,
    monthAppointments,
    monthBlocks,
    monthOverrides,
    t,
    workspace.availabilityRules,
    workspace.timezone,
  ]);
  const weekRange = calendar.range;
  const isCurrentWeek =
    calendar.view === "week" &&
    todayDate >= weekRange.fromDate &&
    todayDate <= weekRange.toDate;
  const startDateSelection = () => {
    setSelectedDates([]);
    setSelectedDateSnapshots({});
    setProcessedDates([]);
    setDateSelectionMode(true);
  };
  const cancelDateSelection = () => {
    setSelectedDates([]);
    setSelectedDateSnapshots({});
    setProcessedDates([]);
    setDateSelectionMode(false);
  };
  const toggleSelectedDate = (date: string) => {
    setProcessedDates([]);
    const isSelected = selectedDates.includes(date);
    setSelectedDates((current) =>
      isSelected
        ? current.filter((selectedDate) => selectedDate !== date)
        : [...current, date].sort(),
    );
    setSelectedDateSnapshots((current) => {
      if (isSelected) {
        const remaining = { ...current };
        delete remaining[date];
        return remaining;
      }
      const month = monthItems.find((item) => item.month === date.slice(0, 7));
      const day = month?.days.find((candidate) => candidate.date === date);
      if (!day) return current;
      return {
        ...current,
        [date]: {
          appointments: findAvailabilityConflicts(monthAppointments, {
            date,
            endLocalTime: null,
            kind: "closed",
            startLocalTime: null,
            timezone: workspace.timezone,
          }),
          date,
          isClosed: day.isClosed,
        },
      };
    });
  };
  const applyBulkOverrides = async (drafts: AvailabilityOverrideDraft[]) => {
    await calendar.saveDateOverrides(drafts);
    setProcessedDates(drafts.map((draft) => draft.date));
    setSelectedDates([]);
    setSelectedDateSnapshots({});
    setBulkMode(null);
  };
  const applyWeeklyAvailability = async (
    drafts: Parameters<typeof calendar.saveWeeklyAvailability>[0],
  ) => {
    await calendar.saveWeeklyAvailability(drafts);
    onWorkspaceSaved();
    setWeeklyAvailabilityVisible(false);
    cancelDateSelection();
  };

  // Same selected-day control in day and week view, always under the period navigation.
  const selectedDayLabel = formatDate(
    new Date(`${calendar.selectedDate}T12:00:00.000Z`),
    locale,
    { day: "numeric", month: "numeric", timeZone: "UTC", weekday: "short" },
  );
  const dayAvailabilityControl = (
    <View style={styles.dayAvailabilityControl}>
      <Text style={styles.dayAvailabilityStatus}>
        {calendar.view === "week" ? `${selectedDayLabel} · ` : ""}
        {effectiveAvailability.isClosed
          ? t("mobile.calendarDayClosedStatus")
          : `${t("mobile.calendarDayWorkingHours")}: ${dayStartTime.slice(0, 5)}–${dayEndTime.slice(0, 5)}`}
      </Text>
      <ActionButton
        disabled={!client || calendarUnavailable}
        label={t("mobile.calendarDaySettings")}
        onPress={() => setDaySettingsVisible(true)}
        size="compact"
        variant="secondary"
      />
    </View>
  );

  return (
    <>
      <View
        style={[
          styles.content,
          calendar.view === "month" && styles.fullscreenMonthContent,
        ]}
      >
        <View>
          <DashboardPageHeader title={t("mobile.calendar")} />
          <View style={styles.calendarToolbar}>
            <View accessibilityRole="tablist" style={styles.viewSwitcher}>
              <CalendarViewButton
                active={calendar.view === "day"}
                label={t("mobile.calendarDayView")}
                onPress={() => leaveMonth("day")}
              />
              <CalendarViewButton
                active={calendar.view === "week"}
                label={t("mobile.calendarWeekView")}
                onPress={() => leaveMonth("week")}
              />
              <CalendarViewButton
                active={calendar.view === "month"}
                label={t("mobile.calendarMonthView")}
                onPress={openMonthPicker}
              />
            </View>
          </View>
        </View>
        {calendar.view !== "month" ? (
          <View style={styles.calendarCard}>
            {calendar.view === "day" ? (
              <CalendarPeriodNavigation
                disabled={navigationDisabled}
                nextLabel={t("mobile.calendarNext")}
                onNext={calendar.goToNext}
                onPrevious={calendar.goToPrevious}
                onToday={
                  calendar.selectedDate === todayDate
                    ? undefined
                    : calendar.goToToday
                }
                previousLabel={t("mobile.calendarPrevious")}
                subtitle={dateLabel}
                subtitleAccessibilityLabel={getAccessibleCalendarLabel(
                  calendar.selectedDate,
                  "day",
                  locale,
                  workspace.timezone,
                )}
                t={t}
                title={t("mobile.daySchedule")}
                todayLabel={t("mobile.today")}
              />
            ) : null}
            {calendar.view === "day" || calendarLoadFailed
              ? dayAvailabilityControl
              : null}
            {calendarLoadFailed ? (
              <View style={styles.calendarLoadError}>
                <Text
                  accessibilityRole="alert"
                  style={styles.calendarLoadErrorTitle}
                >
                  {t("mobile.calendarLoadFailed")}
                </Text>
                <Text style={styles.helper}>
                  {t("mobile.calendarLoadFailedDescription")}
                </Text>
                <ActionButton
                  label={t("common.retry")}
                  onPress={() => void calendar.reload()}
                  size="compact"
                  variant="secondary"
                />
              </View>
            ) : calendar.view === "week" ? (
              <WeekCalendar
                dayControl={dayAvailabilityControl}
                days={week}
                disabled={navigationDisabled}
                locale={locale}
                isCurrentWeek={isCurrentWeek}
                onMoveAppointment={
                  onMoveAppointment
                    ? (appointment, date, minute) =>
                        onMoveAppointment(
                          appointment,
                          getDayTimelineSlotStart(
                            date,
                            minute,
                            workspace.timezone,
                          ),
                        )
                    : undefined
                }
                onDragActiveChange={onDragActiveChange}
                pendingMove={pendingMove}
                onNext={calendar.goToNext}
                onPressAppointment={onSelectAppointment}
                onPressBlock={(block) =>
                  openBlockEditor(
                    getPersonalBlockDraft(block, workspace.timezone),
                    block.id,
                  )
                }
                onPrevious={calendar.goToPrevious}
                onPressDay={(date) => {
                  calendar.setSelectedDate(date);
                }}
                onToday={calendar.goToToday}
                weekLabel={dateLabel}
                onPressTime={
                  onSelectTime
                    ? (date, minute) =>
                        openSlotAction(
                          date,
                          minute,
                          week.find((day) => day.date === date)?.endMinute ??
                            17 * 60,
                        )
                    : undefined
                }
                selectedDate={calendar.selectedDate}
                t={t}
                timezone={workspace.timezone}
              />
            ) : (
              <DayTimeline
                isLoading={calendar.isLoading}
                onMoreBelowChange={onDayMoreBelowChange}
                pageScrollEvents={pageScrollEvents}
                pageScrollRef={pageScrollRef}
                highlightedMinute={
                  slotAction?.date === calendar.selectedDate
                    ? slotAction.rowMinute
                    : null
                }
                onPressAppointment={onSelectAppointment}
                onPressBlock={(block) =>
                  openBlockEditor(
                    getPersonalBlockDraft(block, workspace.timezone),
                    block.id,
                  )
                }
                onPressEmptySlot={
                  onSelectTime
                    ? (minute) =>
                        openSlotAction(
                          calendar.selectedDate,
                          minute,
                          timeline.endMinute,
                        )
                    : undefined
                }
                t={t}
                timeline={timeline}
                selectedDate={calendar.selectedDate}
                timezone={workspace.timezone}
                locale={locale}
              />
            )}
            {calendar.view === "day" && !calendarLoadFailed ? (
              <CancelledAppointmentsRow
                count={cancelledAppointments.length}
                onPress={() => setCancelledVisible(true)}
                t={t}
              />
            ) : null}
            {calendar.isLoading && !demoData ? (
              <View
                accessibilityLiveRegion="polite"
                pointerEvents="none"
                style={styles.calendarLoadingOverlay}
              >
                <ActivityIndicator color={colors.accent} size="small" />
                <Text style={styles.calendarLoadingText}>
                  {t("common.loading")}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
        {calendar.view === "month" ? (
          <View style={styles.monthArea}>
            <MonthCalendar
              isBulkSaving={calendar.isSaving}
              loadNext={monthWindow.loadNext}
              loadPrevious={monthWindow.loadPrevious}
              locale={locale}
              months={monthItems}
              closedDateCount={selectionSummary.closedDates.length}
              onCancelSelection={cancelDateSelection}
              onCloseOpenDates={() => setBulkMode("close")}
              onConfigureSelectedDates={() => setBulkMode("configure")}
              onRepeatWeekly={() => setWeeklyAvailabilityVisible(true)}
              onSelectDate={(date) => {
                // A second tap on the selected day opens it.
                if (date === calendar.selectedDate) leaveMonth("day");
                else calendar.setSelectedDate(date);
              }}
              selectedDate={calendar.selectedDate}
              dayCard={
                monthDay ? (
                  <MonthDayCard
                    bookings={monthDay.bookings}
                    cancelledCount={cancelledAppointments.length}
                    onOpenCancelled={() => setCancelledVisible(true)}
                    hoursLabel={monthDay.hoursLabel}
                    onOpenDay={() => leaveMonth("day")}
                    t={t}
                    title={dateLabel}
                  />
                ) : null
              }
              onStartSelection={startDateSelection}
              onToggleDate={toggleSelectedDate}
              openDateCount={selectionSummary.openDates.length}
              processedDates={processedDates}
              selectedDates={selectedDates}
              selectionEnabled={Boolean(client)}
              selectionMode={isDateSelectionMode}
              t={t}
            />
          </View>
        ) : null}
        <BulkAvailabilityOverrideModal
          appointmentsByDate={appointmentsByDate}
          closedDateCount={selectionSummary.closedDates.length}
          dates={bulkActionDates}
          error={calendar.error}
          isSaving={calendar.isSaving}
          locale={locale}
          mode={bulkMode ?? "close"}
          openDateCount={selectionSummary.openDates.length}
          onApply={applyBulkOverrides}
          onClose={() => setBulkMode(null)}
          t={t}
          timezone={workspace.timezone}
          visible={bulkMode !== null}
        />
        <WeeklyAvailabilityModal
          dates={selectedDates}
          error={calendar.error}
          isSaving={calendar.isSaving}
          locale={locale}
          onApply={applyWeeklyAvailability}
          onClose={() => setWeeklyAvailabilityVisible(false)}
          t={t}
          visible={isWeeklyAvailabilityVisible}
        />
      </View>
      <CancelledAppointmentsModal
        appointments={cancelledAppointments}
        locale={locale}
        onClose={() => setCancelledVisible(false)}
        onDismissed={() => {
          const next = afterCancelledDismissed.current;
          afterCancelledDismissed.current = null;
          next?.();
        }}
        onSelect={(appointment) => {
          afterCancelledDismissed.current = () =>
            onSelectAppointment?.(appointment);
          setCancelledVisible(false);
        }}
        t={t}
        timezone={workspace.timezone}
        visible={isCancelledVisible}
      />
      <AvailabilityDateOverrideModal
        appointments={selectedDayAppointments}
        canAddBreak={Boolean(client)}
        date={calendar.selectedDate}
        endLocalTime={dayEndTime}
        error={calendar.error}
        hasOverride={calendar.dateOverrides.some(
          (override) => override.work_date === calendar.selectedDate,
        )}
        initialIsClosed={effectiveAvailability.isClosed}
        isSaving={calendar.isSaving}
        locale={locale}
        onClear={async () => {
          await calendar.clearDateOverride(calendar.selectedDate);
          setDaySettingsVisible(false);
          onFeedback(t("mobile.calendarDayResetDone"));
        }}
        onClose={() => setDaySettingsVisible(false)}
        onAddBreak={() => {
          const date = calendar.selectedDate;
          afterDaySettingsDismissed.current = () =>
            openBlockEditor(createDefaultPersonalBlockDraft(date));
          setDaySettingsVisible(false);
        }}
        onDismissed={() => {
          const next = afterDaySettingsDismissed.current;
          afterDaySettingsDismissed.current = null;
          next?.();
        }}
        onSave={async (draft: AvailabilityOverrideDraft) => {
          await calendar.saveDateOverride(draft);
          setDaySettingsVisible(false);
          onFeedback(
            t(
              draft.kind === "closed"
                ? "mobile.calendarDayClosedSaved"
                : "mobile.calendarDayHoursSaved",
            ),
          );
        }}
        startLocalTime={dayStartTime}
        t={t}
        timezone={workspace.timezone}
        visible={isDaySettingsVisible}
      />
      <PersonalBlockModal
        error={calendar.error}
        initialDraft={blockDraft}
        isEditing={editingBlockId !== null}
        isSaving={calendar.isSaving}
        locale={locale}
        onClose={() => setBlockModalVisible(false)}
        onDelete={
          editingBlockId
            ? async () => {
                await calendar.removeBlock(editingBlockId);
                setBlockModalVisible(false);
                setEditingBlockId(null);
                onFeedback(t("mobile.personalBlockDeleted"));
              }
            : undefined
        }
        onSave={async (draft: PersonalBlockDraft) => {
          if (editingBlockId) {
            await calendar.updateBlock(editingBlockId, draft);
          } else {
            await calendar.saveBlock(draft);
          }
          setBlockModalVisible(false);
          setEditingBlockId(null);
          onFeedback(
            t(
              editingBlockId
                ? "mobile.personalBlockUpdated"
                : "mobile.personalBlockCreated",
            ),
          );
        }}
        t={t}
        visible={isBlockModalVisible}
      />
      <CalendarSlotActionModal
        canCreateBreak={Boolean(client)}
        dateLabel={
          slotAction
            ? formatAccessibleDate(
                new Date(slotAction.startsAt),
                locale,
                workspace.timezone,
              )
            : ""
        }
        onAddBreak={() => {
          if (!slotAction) return;
          openBlockEditor(
            getPersonalBlockDraftForSlot(
              slotAction.startsAt,
              workspace.timezone,
            ),
          );
        }}
        onAddBooking={() => {
          if (slotAction) onSelectTime?.(slotAction.date, slotAction.startsAt);
        }}
        onClose={() => setSlotAction(null)}
        onSelectTime={(startsAt) =>
          setSlotAction((current) =>
            current ? { ...current, startsAt } : current,
          )
        }
        selectedStartsAt={slotAction?.startsAt ?? ""}
        t={t}
        timeOptions={getFormattedTimeOptions(
          slotAction?.timeOptions ?? [],
          locale,
          workspace.timezone,
        )}
        visible={slotAction !== null}
      />
    </>
  );
}

function getFormattedTimeOptions(
  values: readonly string[],
  locale: DashboardTabProps["locale"],
  timezone: string,
): CalendarTimeOption[] {
  return values.map((startsAt) => ({
    label: formatTime(new Date(startsAt), locale, {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: timezone,
    }),
    startsAt,
  }));
}

function CalendarViewButton({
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
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.viewButton,
        active && styles.viewButtonActive,
        pressed && styles.viewButtonPressed,
      ]}
    >
      <Text
        style={[styles.viewButtonText, active && styles.viewButtonTextActive]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.section },
  fullscreenMonthContent: { flex: 1, gap: 8, minHeight: 0 },
  monthArea: { flex: 1, minHeight: 0 },
  calendarCard: { position: "relative" },
  dayAvailabilityControl: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
    marginBottom: 12,
  },
  dayAvailabilityStatus: {
    ...typography.label,
    color: colors.secondaryText,
    flex: 1,
  },
  calendarLoadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    backgroundColor: colors.loadingVeil,
    borderRadius: radii.surface,
    flexDirection: "row",
    gap: 10,
    justifyContent: "center",
    zIndex: 1,
  },
  calendarLoadingText: {
    ...typography.caption,
    color: colors.secondaryText,
    fontWeight: "600",
  },
  calendarToolbar: {
    alignItems: "stretch",
    gap: 8,
    marginTop: 8,
  },
  calendarLoadError: { alignItems: "flex-start", gap: 8, paddingVertical: 24 },
  calendarLoadErrorTitle: {
    ...typography.label,
    color: colors.primaryText,
    fontWeight: "700",
  },
  helper: { ...typography.body, color: colors.secondaryText },
  viewButton: {
    alignItems: "center",
    borderColor: "transparent",
    borderRadius: radii.control,
    borderWidth: 1,
    flex: 1,
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  viewButtonActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  viewButtonPressed: { opacity: 0.78 },
  viewButtonText: { ...typography.label, color: colors.secondaryText },
  viewButtonTextActive: { color: colors.accent, fontWeight: "700" },
  viewSwitcher: {
    alignSelf: "stretch",
    backgroundColor: colors.subtleSurface,
    borderRadius: radii.control,
    flexDirection: "row",
    gap: 4,
    padding: 4,
  },
});

function formatMinuteOfDay(minute: number) {
  const hours = Math.floor(minute / 60);
  const minutes = minute % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}
