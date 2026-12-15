import type { MessageKey, SupportedLocale } from "@schedule-app/i18n";
import {
  formatAccessibleDate,
  formatDate,
  getDateTimeFormat,
} from "@schedule-app/i18n";
import {
  type ReactNode,
  type RefObject,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Animated,
  PanResponder,
  Pressable,
  type ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { getAppointmentStatusLabel } from "../../components/AppointmentStatusBadge";
import type { MasterAppointment } from "../../features/appointments/manualBooking";
import { canRescheduleAppointment } from "../../features/appointments/rescheduleAppointment";
import type { PersonalBlock } from "../../features/availability/personalBlocks";
import { getTodayCalendarDate } from "../../features/calendar/calendar";
import { getCalendarWorkloadLevel } from "../../features/calendar/calendarWorkload";
import { formatTimelineTime } from "../../features/calendar/dayTimeline";
import type {
  WeekCalendarDay,
  WeekCalendarEvent,
} from "../../features/calendar/weekCalendar";
import { colors } from "../../theme/tokens";
import { CalendarEventLegend } from "./CalendarEventLegend";
import { CalendarPeriodNavigation } from "./CalendarPeriodNavigation";
import { CalendarWorkloadLegend } from "./CalendarWorkloadLegend";
import {
  groupWeekCalendarSlots,
  WEEK_CALENDAR_VISIBLE_SLOT_HEIGHT,
} from "./weekCalendarTouchTarget";

const calendarTimeGutterWidth = 36;

type WeekCalendarProps = {
  /** Selected-day controls, placed under the period navigation as in the day view. */
  readonly dayControl?: ReactNode;
  readonly days: readonly WeekCalendarDay[];
  readonly disabled?: boolean;
  readonly isCurrentWeek: boolean;
  readonly locale: SupportedLocale;
  readonly onNext: () => void;
  /** Drop of a dragged booking on another day and local minute. */
  readonly onMoveAppointment?: (
    appointment: MasterAppointment,
    date: string,
    minute: number,
  ) => void;
  readonly onPressAppointment?: (appointment: MasterAppointment) => void;
  readonly onPressBlock?: (block: PersonalBlock) => void;
  readonly onPressDay?: (date: string) => void;
  readonly onPressTime?: (date: string, minute: number) => void;
  readonly onPrevious: () => void;
  readonly onToday: () => void;
  /** The page scroll view; it is frozen while a booking is dragged. */
  readonly pageScrollRef?: RefObject<ScrollView | null>;
  readonly selectedDate: string;
  readonly t: (key: MessageKey) => string;
  readonly timezone: string;
  readonly weekLabel: string;
};

export function WeekCalendar({
  dayControl,
  days,
  disabled = false,
  isCurrentWeek,
  locale,
  onMoveAppointment,
  onNext,
  onPressAppointment,
  onPressBlock,
  onPressDay,
  onPressTime,
  onPrevious,
  onToday,
  pageScrollRef,
  selectedDate,
  t,
  timezone,
  weekLabel,
}: WeekCalendarProps) {
  const [columnWidth, setColumnWidth] = useState(0);
  const [draggingDate, setDraggingDate] = useState<string | null>(null);
  const setPageScroll = (enabled: boolean) => {
    // Freezes the page so the finger moves the booking, not the page (iOS).
    try {
      pageScrollRef?.current?.setNativeProps?.({ scrollEnabled: enabled });
    } catch {
      // Web has no native props; the page does not scroll on mouse drag.
    }
  };
  const canDrag = Boolean(onMoveAppointment) && !disabled && columnWidth > 0;
  const todayDate = getTodayCalendarDate(timezone);
  const openDays = days.filter((day) => !day.isClosed);
  const startMinute = Math.min(
    ...(openDays.length ? openDays : days).map((day) => day.startMinute),
  );
  const endMinute = Math.max(
    ...(openDays.length ? openDays : days).map((day) => day.endMinute),
  );
  const timeSlots = createCompactSlots(startMinute, endMinute);
  const timeSlotGroups = groupWeekCalendarSlots(timeSlots);
  const totalEvents = days.reduce((total, day) => total + day.bookingCount, 0);

  return (
    <View
      accessibilityLabel={t("mobile.calendarWeekView")}
      accessibilityRole="summary"
      style={styles.root}
    >
      <CalendarPeriodNavigation
        disabled={disabled}
        nextLabel={t("mobile.calendarNextWeek")}
        onNext={onNext}
        onPrevious={onPrevious}
        onToday={isCurrentWeek ? undefined : onToday}
        previousLabel={t("mobile.calendarPreviousWeek")}
        subtitle={
          totalEvents
            ? `${totalEvents} ${t("mobile.weekBookings")}`
            : t("mobile.weekNoBookings")
        }
        t={t}
        title={weekLabel}
        todayLabel={t("mobile.today")}
      />
      {dayControl}
      <View style={styles.weekHeaderRow}>
        <View style={styles.timeHeader} />
        <View style={styles.dayHeaderColumns}>
          {days.map((day) => (
            <Pressable
              accessibilityLabel={getWeekDayAccessibilityLabel(
                day,
                locale,
                timezone,
                t,
              )}
              accessibilityRole="button"
              accessibilityState={{ selected: day.date === selectedDate }}
              key={day.date}
              onPress={() => onPressDay?.(day.date)}
              testID="calendar-week-date"
              style={({ pressed }) => [
                styles.weekDayHeader,
                day.isClosed && styles.weekDayHeaderClosed,
                pressed && styles.pressed,
              ]}
            >
              <Text numberOfLines={1} style={styles.weekDayName}>
                {formatWeekday(day.date, locale)}
              </Text>
              <View
                style={[
                  styles.weekDayNumberCircle,
                  day.date === todayDate && styles.weekDayNumberToday,
                  day.date === selectedDate && styles.weekDayNumberSelected,
                ]}
              >
                <Text
                  style={[
                    styles.weekDayNumber,
                    day.date === todayDate && styles.weekDayNumberTodayText,
                    day.date === selectedDate &&
                      styles.weekDayNumberSelectedText,
                  ]}
                >
                  {day.date.slice(-2).replace(/^0/, "")}
                </Text>
              </View>
              {/* Load bar: width follows booked share of the working day. */}
              <View style={styles.weekDayLoadTrack}>
                <View
                  style={[
                    styles.weekDayLoadFill,
                    {
                      backgroundColor: getWorkloadColor(day.workloadPercent),
                      width: `${Math.min(day.workloadPercent ?? 0, 100)}%`,
                    },
                  ]}
                />
              </View>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.schedule}>
        <View style={styles.timeGutter}>
          {timeSlots.map((minute) => (
            <View key={minute} style={styles.timeRow}>
              <Text style={styles.timeLabel}>
                {minute % 60 === 0 ? formatTimelineTime(minute) : ""}
              </Text>
            </View>
          ))}
        </View>
        <View
          onLayout={(event) =>
            setColumnWidth(
              event.nativeEvent.layout.width / Math.max(days.length, 1),
            )
          }
          style={styles.scheduleColumns}
        >
          {days.map((day, dayIndex) => (
            <View
              accessibilityLabel={
                day.isClosed
                  ? `${formatDateLabel(day.date, locale, timezone)}, ${t("mobile.calendarClosed")}`
                  : formatDateLabel(day.date, locale, timezone)
              }
              key={day.date}
              style={[
                styles.scheduleColumn,
                day.isClosed && styles.closedColumn,
                draggingDate === day.date && styles.draggingColumn,
              ]}
            >
              {timeSlotGroups.map((group) => (
                <View
                  key={group.startMinute}
                  style={[
                    styles.gridSlotGroup,
                    { height: group.touchTargetHeight },
                  ]}
                >
                  {group.minutes.length > 1 ? (
                    <View
                      pointerEvents="none"
                      style={[
                        styles.gridSlotHalfHourDivider,
                        { top: WEEK_CALENDAR_VISIBLE_SLOT_HEIGHT },
                      ]}
                    />
                  ) : null}
                  <Pressable
                    accessibilityHint={t("mobile.calendarTapToBook")}
                    accessibilityLabel={`${formatTimelineTime(group.startMinute)}–${formatTimelineTime(group.endMinute)}, ${formatDateLabel(day.date, locale, timezone)}`}
                    accessibilityRole="button"
                    disabled={
                      day.isClosed ||
                      group.startMinute >= day.endMinute ||
                      !onPressTime
                    }
                    onPress={() => onPressTime?.(day.date, group.startMinute)}
                    style={({ pressed }) => [
                      styles.gridSlot,
                      pressed && onPressTime && styles.gridSlotPressed,
                    ]}
                  />
                </View>
              ))}
              {day.events.map((event) =>
                canDrag &&
                onMoveAppointment &&
                event.appointment &&
                canRescheduleAppointment(event.appointment) ? (
                  <DraggableAppointment
                    columnWidth={columnWidth}
                    dayIndex={dayIndex}
                    days={days}
                    gridEndMinute={endMinute}
                    gridStartMinute={startMinute}
                    key={event.id}
                    locale={locale}
                    onDragEnd={() => {
                      setDraggingDate(null);
                      setPageScroll(true);
                    }}
                    onDragStart={() => {
                      setDraggingDate(day.date);
                      setPageScroll(false);
                    }}
                    onDrop={(date, minute) =>
                      onMoveAppointment(
                        event.appointment as MasterAppointment,
                        date,
                        minute,
                      )
                    }
                    timezone={timezone}
                    event={event}
                  >
                    {(dragProps) => (
                      <WeekCalendarEventCard
                        dragProps={dragProps}
                        event={event}
                        gridStartMinute={startMinute}
                        locale={locale}
                        onPressAppointment={onPressAppointment}
                        onPressBlock={onPressBlock}
                        t={t}
                        timezone={timezone}
                      />
                    )}
                  </DraggableAppointment>
                ) : (
                  <WeekCalendarEventCard
                    event={event}
                    gridStartMinute={startMinute}
                    key={event.id}
                    locale={locale}
                    onPressAppointment={onPressAppointment}
                    onPressBlock={onPressBlock}
                    t={t}
                    timezone={timezone}
                  />
                ),
              )}
            </View>
          ))}
        </View>
      </View>
      <CalendarWorkloadLegend t={t} />
      <CalendarEventLegend t={t} />
      <Text style={styles.hint}>
        {onMoveAppointment
          ? `${t("mobile.calendarTapToBook")} ${t("mobile.calendarDragHint")}`
          : t("mobile.calendarTapToBook")}
      </Text>
    </View>
  );
}

type DragProps = {
  readonly isDragging: boolean;
  readonly onLongPress: () => void;
  readonly onPressOut: () => void;
  readonly targetLabel: string | null;
};

function WeekCalendarEventCard({
  dragProps,
  event,
  gridStartMinute,
  locale,
  onPressAppointment,
  onPressBlock,
  t,
  timezone,
}: {
  readonly dragProps?: DragProps;
  readonly event: WeekCalendarEvent;
  readonly gridStartMinute: number;
  readonly locale: SupportedLocale;
  readonly onPressAppointment?: (appointment: MasterAppointment) => void;
  readonly onPressBlock?: (block: PersonalBlock) => void;
  readonly t: WeekCalendarProps["t"];
  readonly timezone: string;
}) {
  const startMinute = getLocalMinutes(event.startAt, timezone);
  const endMinute = Math.max(
    startMinute + 30,
    getLocalMinutes(event.endAt, timezone),
  );
  const top = Math.max(
    ((startMinute - gridStartMinute) / 30) * WEEK_CALENDAR_VISIBLE_SLOT_HEIGHT,
    0,
  );
  const height = Math.max(
    ((endMinute - startMinute) / 30) * WEEK_CALENDAR_VISIBLE_SLOT_HEIGHT - 2,
    22,
  );
  const isOnlineAppointment = event.appointment?.source === "public_booking";
  const statusColor =
    event.kind === "block"
      ? colors.danger
      : event.status === "pending"
        ? colors.pendingText
        : colors.accent;
  const accessibilityLabel =
    event.appointment && event.status
      ? `${event.title}, ${event.subtitle}, ${t(event.appointment.source === "public_booking" ? "mobile.calendarOnlineBooking" : "mobile.calendarManualBooking")}, ${getAppointmentStatusLabel(event.status, t)}`
      : `${event.title}, ${event.subtitle || t("mobile.calendarBreak")}`;
  const content = (
    <>
      <View style={styles.eventTopLine}>
        <Text numberOfLines={1} style={styles.eventTime}>
          {formatTime(event.startAt, locale, timezone)}
        </Text>
        <View
          style={[styles.eventStatusDot, { backgroundColor: statusColor }]}
        />
      </View>
      <Text
        numberOfLines={height >= 48 ? 2 : 1}
        style={[
          styles.eventTitle,
          event.kind === "block" && styles.blockEventText,
        ]}
      >
        {event.title}
      </Text>
      {height >= 48 ? (
        <Text
          numberOfLines={1}
          style={[
            styles.eventSubtitle,
            event.kind === "block" && styles.blockEventText,
          ]}
        >
          {event.subtitle || t("mobile.personalBlocks")}
        </Text>
      ) : null}
    </>
  );

  if (event.kind === "block") {
    if (event.block && onPressBlock) {
      return (
        <Pressable
          accessibilityLabel={`${accessibilityLabel}, ${t("mobile.personalBlockEditTitle")}`}
          accessibilityRole="button"
          onPress={() => onPressBlock(event.block as PersonalBlock)}
          style={({ pressed }) => [
            styles.event,
            styles.blockEvent,
            { height, top },
            pressed && styles.pressed,
          ]}
        >
          {content}
        </Pressable>
      );
    }

    return (
      <View
        accessibilityLabel={accessibilityLabel}
        style={[styles.event, styles.blockEvent, { height, top }]}
      >
        {content}
      </View>
    );
  }

  if (!event.appointment || !onPressAppointment) {
    return (
      <View style={[styles.event, styles.appointmentEvent, { height, top }]}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      delayLongPress={350}
      onLongPress={dragProps?.onLongPress}
      onPress={() => onPressAppointment(event.appointment as MasterAppointment)}
      onPressOut={dragProps?.onPressOut}
      style={({ pressed }) => [
        styles.event,
        isOnlineAppointment
          ? styles.onlineAppointmentEvent
          : styles.appointmentEvent,
        dragProps ? styles.draggableEvent : { height, top },
        dragProps && { height },
        pressed && !dragProps?.isDragging && styles.pressed,
        dragProps?.isDragging && styles.draggingEvent,
      ]}
    >
      {content}
      {dragProps?.targetLabel ? (
        <Text numberOfLines={1} style={styles.dragTarget}>
          {dragProps.targetLabel}
        </Text>
      ) : null}
    </Pressable>
  );
}

const DRAG_STEP_MINUTES = 15;

/** Long press, then drag a booking to another day or time in the week. */
function DraggableAppointment({
  children,
  columnWidth,
  dayIndex,
  days,
  event,
  gridEndMinute,
  gridStartMinute,
  locale,
  onDragEnd,
  onDragStart,
  onDrop,
  timezone,
}: {
  readonly children: (dragProps: DragProps) => ReactNode;
  readonly columnWidth: number;
  readonly dayIndex: number;
  readonly days: readonly WeekCalendarDay[];
  readonly event: WeekCalendarEvent;
  readonly gridEndMinute: number;
  readonly gridStartMinute: number;
  readonly locale: SupportedLocale;
  readonly onDragEnd: () => void;
  readonly onDragStart: () => void;
  readonly onDrop: (date: string, minute: number) => void;
  readonly timezone: string;
}) {
  const startMinute = getLocalMinutes(event.startAt, timezone);
  const durationMinutes = Math.max(
    getLocalMinutes(event.endAt, timezone) - startMinute,
    DRAG_STEP_MINUTES,
  );
  const top = Math.max(
    ((startMinute - gridStartMinute) / 30) * WEEK_CALENDAR_VISIBLE_SLOT_HEIGHT,
    0,
  );
  const pan = useRef(new Animated.ValueXY()).current;
  const dragging = useRef(false);
  const granted = useRef(false);
  const target = useRef<{ dayIndex: number; minute: number } | null>(null);
  const [isDragging, setDragging] = useState(false);
  const [targetLabel, setTargetLabel] = useState<string | null>(null);
  const latest = useRef({
    columnWidth,
    dayIndex,
    days,
    onDragEnd,
    onDragStart,
    onDrop,
  });
  latest.current = {
    columnWidth,
    dayIndex,
    days,
    onDragEnd,
    onDragStart,
    onDrop,
  };

  function targetFor(dx: number, dy: number) {
    const { columnWidth: width, dayIndex: from, days: week } = latest.current;
    const nextDay = Math.min(
      Math.max(from + Math.round(dx / Math.max(width, 1)), 0),
      week.length - 1,
    );
    const rawShift = (dy / WEEK_CALENDAR_VISIBLE_SLOT_HEIGHT) * 30;
    const shift = Math.round(rawShift / DRAG_STEP_MINUTES) * DRAG_STEP_MINUTES;
    const minute = Math.min(
      Math.max(startMinute + shift, gridStartMinute),
      Math.max(gridEndMinute - durationMinutes, gridStartMinute),
    );
    return { dayIndex: nextDay, minute };
  }

  function finish(drop: boolean) {
    const result = target.current;
    dragging.current = false;
    granted.current = false;
    target.current = null;
    setDragging(false);
    setTargetLabel(null);
    pan.setValue({ x: 0, y: 0 });
    latest.current.onDragEnd();
    if (!drop || !result) return;
    const { dayIndex: from, days: week, onDrop: dropAt } = latest.current;
    const day = week[result.dayIndex];
    if (!day || (result.dayIndex === from && result.minute === startMinute)) {
      return;
    }
    dropAt(day.date, result.minute);
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: handlers read the latest props through refs
  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: () => dragging.current,
        onMoveShouldSetPanResponderCapture: () => dragging.current,
        onPanResponderGrant: () => {
          granted.current = true;
        },
        onPanResponderMove: (_event, gesture) => {
          pan.setValue({ x: gesture.dx, y: gesture.dy });
          const next = targetFor(gesture.dx, gesture.dy);
          const previous = target.current;
          if (
            previous?.dayIndex !== next.dayIndex ||
            previous.minute !== next.minute
          ) {
            target.current = next;
            const day = latest.current.days[next.dayIndex];
            setTargetLabel(
              day
                ? `${formatWeekday(day.date, locale)} ${formatTimelineTime(next.minute)}`
                : null,
            );
          }
        },
        onPanResponderRelease: () => finish(true),
        onPanResponderTerminate: () => finish(false),
        onPanResponderTerminationRequest: () => false,
      }),
    [],
  );

  return (
    <Animated.View
      {...responder.panHandlers}
      style={[
        styles.draggableWrapper,
        {
          top,
          transform: pan.getTranslateTransform(),
          zIndex: isDragging ? 10 : 1,
        },
      ]}
    >
      {children({
        isDragging,
        onLongPress: () => {
          dragging.current = true;
          setDragging(true);
          latest.current.onDragStart?.();
        },
        onPressOut: () => {
          // A long press released without moving ends the drag. When the
          // drag takes over the touch, the grant follows this press out.
          setTimeout(() => {
            if (dragging.current && !granted.current) finish(false);
          }, 60);
        },
        targetLabel,
      })}
    </Animated.View>
  );
}

function createCompactSlots(startMinute: number, endMinute: number): number[] {
  const firstSlot = Math.floor(startMinute / 30) * 30;
  const lastSlot = Math.ceil(endMinute / 30) * 30;
  return Array.from(
    { length: Math.max((lastSlot - firstSlot) / 30, 1) },
    (_, index) => firstSlot + index * 30,
  );
}

function formatDateLabel(
  date: string,
  locale: SupportedLocale,
  timezone: string,
): string {
  return formatAccessibleDate(
    new Date(`${date}T12:00:00.000Z`),
    locale,
    timezone,
  );
}

function formatTime(
  value: string,
  locale: SupportedLocale,
  timezone: string,
): string {
  return formatDate(new Date(value), locale, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
  });
}

function formatWeekday(date: string, locale: SupportedLocale): string {
  return formatDate(new Date(`${date}T12:00:00.000Z`), locale, {
    timeZone: "UTC",
    weekday: "short",
  }).replace(".", "");
}

function getLocalMinutes(value: string, timezone: string): number {
  const parts = getDateTimeFormat("en-GB", {
    hour: "2-digit",
    hourCycle: "h23",
    minute: "2-digit",
    timeZone: timezone,
  }).formatToParts(new Date(value));
  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)]),
  );
  return values.hour * 60 + values.minute;
}

const styles = StyleSheet.create({
  appointmentEvent: {
    backgroundColor: colors.accentSoft,
    borderLeftColor: colors.accent,
  },
  onlineAppointmentEvent: {
    backgroundColor: colors.scheduleOnlineSoft,
    borderLeftColor: colors.scheduleOnline,
  },
  blockEvent: {
    backgroundColor: colors.dangerSoft,
    borderLeftColor: colors.danger,
  },
  blockEventText: { color: colors.danger },
  closedColumn: { backgroundColor: colors.canvas },
  dayHeaderColumns: { flex: 1, flexDirection: "row", minWidth: 0 },
  dragTarget: {
    backgroundColor: colors.selectedFill,
    borderRadius: 3,
    color: colors.actionText,
    fontSize: 9,
    fontWeight: "700",
    lineHeight: 12,
    marginTop: 2,
    paddingHorizontal: 2,
  },
  draggableEvent: { left: 0, right: 0, top: 0 },
  draggableWrapper: { left: 1, position: "absolute", right: 1 },
  draggingColumn: { overflow: "visible", zIndex: 5 },
  draggingEvent: {
    elevation: 6,
    opacity: 0.92,
    shadowColor: "#000",
    shadowOffset: { height: 3, width: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  event: {
    borderLeftWidth: 2,
    borderRadius: 4,
    left: 1,
    overflow: "hidden",
    paddingHorizontal: 3,
    paddingVertical: 2,
    position: "absolute",
    right: 1,
  },
  eventStatusDot: { borderRadius: 999, height: 4, width: 4 },
  eventSubtitle: { color: colors.secondaryText, fontSize: 8, lineHeight: 10 },
  eventTime: { color: colors.secondaryText, fontSize: 8, lineHeight: 9 },
  eventTitle: {
    color: colors.primaryText,
    fontSize: 9,
    fontWeight: "700",
    lineHeight: 11,
  },
  eventTopLine: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  gridSlot: {
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
  gridSlotGroup: {
    borderBottomColor: colors.borderSubtle,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderLeftColor: colors.borderSubtle,
    borderLeftWidth: StyleSheet.hairlineWidth,
    position: "relative",
  },
  gridSlotHalfHourDivider: {
    borderBottomColor: colors.borderSubtle,
    borderBottomWidth: StyleSheet.hairlineWidth,
    left: 0,
    position: "absolute",
    right: 0,
  },
  gridSlotPressed: { backgroundColor: colors.accentSoft },
  hint: {
    color: colors.secondaryText,
    fontSize: 10,
    lineHeight: 14,
    marginTop: 8,
    textAlign: "center",
  },
  pressed: { opacity: 0.72 },
  root: { minWidth: 0 },
  schedule: { flexDirection: "row", minWidth: 0 },
  scheduleColumn: {
    flex: 1,
    minWidth: 0,
    overflow: "hidden",
    position: "relative",
  },
  scheduleColumns: { flex: 1, flexDirection: "row", minWidth: 0 },
  timeGutter: { width: calendarTimeGutterWidth },
  timeHeader: { width: calendarTimeGutterWidth },
  timeLabel: {
    color: colors.secondaryText,
    fontSize: 8,
    lineHeight: 10,
    textAlign: "right",
  },
  timeRow: {
    alignItems: "flex-end",
    height: WEEK_CALENDAR_VISIBLE_SLOT_HEIGHT,
    justifyContent: "flex-start",
    paddingRight: 4,
    paddingTop: 2,
  },
  weekDayHeader: {
    alignItems: "center",
    borderBottomColor: colors.borderSubtle,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flex: 1,
    minWidth: 0,
    paddingBottom: 4,
    paddingHorizontal: 1,
    paddingTop: 3,
  },
  weekDayHeaderClosed: {
    backgroundColor: colors.subtleSurface,
    borderRadius: 8,
  },
  weekDayLoadFill: { borderRadius: 999, height: 3 },
  weekDayLoadTrack: {
    backgroundColor: colors.borderSubtle,
    borderRadius: 999,
    height: 3,
    marginTop: 4,
    overflow: "hidden",
    width: "70%",
  },
  weekDayName: {
    color: colors.secondaryText,
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 14,
    textAlign: "center",
    textTransform: "uppercase",
  },
  weekDayNumber: {
    color: colors.primaryText,
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 20,
  },
  weekDayNumberCircle: {
    alignItems: "center",
    borderRadius: 999,
    height: 32,
    justifyContent: "center",
    marginTop: 2,
    width: 32,
  },
  weekDayNumberSelected: { backgroundColor: colors.selectedFill },
  weekDayNumberSelectedText: { color: colors.actionText },
  weekDayNumberToday: { borderColor: colors.accent, borderWidth: 1.5 },
  weekDayNumberTodayText: { color: colors.accent },
  weekHeaderRow: { flexDirection: "row", marginBottom: 2 },
});

function getWorkloadColor(workloadPercent: number | null): string {
  switch (getCalendarWorkloadLevel(workloadPercent)) {
    case "high":
      return colors.danger;
    case "medium":
      return colors.pendingText;
    default:
      return colors.accent;
  }
}

function getWeekDayAccessibilityLabel(
  day: WeekCalendarDay,
  locale: SupportedLocale,
  timezone: string,
  t: WeekCalendarProps["t"],
): string {
  const parts = [
    formatDateLabel(day.date, locale, timezone),
    day.isClosed ? t("mobile.calendarClosed") : "",
    `${day.bookingCount} ${t("mobile.weekBookings")}`,
    day.workloadPercent === null
      ? ""
      : `${day.workloadPercent}% ${t("mobile.calendarWorkload")}`,
  ];
  return parts.filter(Boolean).join(", ");
}
