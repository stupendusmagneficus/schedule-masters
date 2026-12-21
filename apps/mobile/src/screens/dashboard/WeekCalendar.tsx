import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import type { MessageKey, SupportedLocale } from "@schedule-app/i18n";
import {
  formatAccessibleDate,
  formatDate,
  getDateTimeFormat,
} from "@schedule-app/i18n";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";

import { getAppointmentStatusLabel } from "../../components/AppointmentStatusBadge";
import { shouldShowAppointmentStatus } from "../../features/appointments/appointmentStatusVisibility";
import type { MasterAppointment } from "../../features/appointments/manualBooking";
import { canRescheduleAppointment } from "../../features/appointments/rescheduleAppointment";
import type { PersonalBlock } from "../../features/availability/personalBlocks";
import { getAppointmentVisualState } from "../../features/calendar/appointmentVisualState";
import { getTodayCalendarDate } from "../../features/calendar/calendar";
import { getCalendarWorkloadLevel } from "../../features/calendar/calendarWorkload";
import { formatTimelineTime } from "../../features/calendar/dayTimeline";
import {
  type EventLane,
  getEventLanes,
  getLaneFrame,
} from "../../features/calendar/overlapLanes";
import type {
  WeekCalendarDay,
  WeekCalendarEvent,
} from "../../features/calendar/weekCalendar";
import { useWorkspaceLocations } from "../../features/locations/WorkspaceLocationsContext";
import {
  findLocation,
  getLocationCode,
} from "../../features/locations/workspaceLocations";
import { getLocationColorValue } from "../../theme/locationColors";
import { colors } from "../../theme/tokens";
import {
  appointmentCardStyles,
  appointmentDetailStyles,
  appointmentTitleStyles,
  getPlaceBarStyle,
} from "./appointmentVisualStyles";
import { CalendarEventLegend } from "./CalendarEventLegend";
import { CalendarPeriodNavigation } from "./CalendarPeriodNavigation";
import { CalendarWorkloadLegend } from "./CalendarWorkloadLegend";
import { getWeekDragTarget, WEEK_DRAG_STEP_MINUTES } from "./weekCalendarDrag";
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
  /**
   * A dropped booking that is being saved or waits for the master to
   * confirm a taken time: drawn at its new place until the move settles.
   */
  readonly pendingMove?: WeekPendingMove | null;
  readonly onToday: () => void;
  /**
   * A booking drag started or ended. The page freezes its scroll through
   * its `scrollEnabled` prop while a drag is active.
   */
  readonly onDragActiveChange?: (active: boolean) => void;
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
  onDragActiveChange,
  onPrevious,
  onToday,
  pendingMove,
  selectedDate,
  t,
  timezone,
  weekLabel,
}: WeekCalendarProps) {
  const [columnWidth, setColumnWidth] = useState(0);
  // The lifted booking is drawn as a separate overlay above the columns.
  // Nothing inside the touched column changes its z-order while the finger
  // is down: on iOS (Fabric) a zIndex change re-inserts the native view and
  // UIKit cancels the touch, which ended every drag right after it started.
  const [drag, setDrag] = useState<WeekDragState | null>(null);
  const now = useMinuteClock();
  const dragActiveChange = useRef(onDragActiveChange);
  dragActiveChange.current = onDragActiveChange;
  // Leaving the week mid-drag must not leave the page frozen.
  useEffect(() => () => dragActiveChange.current?.(false), []);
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
  const pendingPreview = getPendingPreview(pendingMove, days, timezone);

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
          {days.map((day, dayIndex) => {
            const lanes = getEventLanes(
              day.events.map((event) => ({
                endMinute: getLocalMinutes(event.endAt, timezone),
                id: event.id,
                startMinute: getLocalMinutes(event.startAt, timezone),
              })),
            );
            return (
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
                      lane={lanes.get(event.id)}
                      locale={locale}
                      onDragEnd={() => {
                        setDrag(null);
                        onDragActiveChange?.(false);
                      }}
                      onDragMove={(target) =>
                        setDrag((current) =>
                          current ? { ...current, ...target } : current,
                        )
                      }
                      onDragStart={(target) => {
                        setDrag({ eventId: event.id, ...target });
                        onDragActiveChange?.(true);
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
                          dragProps={
                            pendingMove?.appointmentId === event.id
                              ? { ...dragProps, isDragging: true }
                              : dragProps
                          }
                          event={event}
                          gridStartMinute={startMinute}
                          locale={locale}
                          now={now}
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
                      lane={lanes.get(event.id)}
                      locale={locale}
                      now={now}
                      onPressAppointment={onPressAppointment}
                      onPressBlock={onPressBlock}
                      t={t}
                      timezone={timezone}
                    />
                  ),
                )}
              </View>
            );
          })}
          {(drag ?? pendingPreview) ? (
            <WeekDragPreview
              columnWidth={columnWidth}
              days={days}
              drag={(drag ?? pendingPreview) as WeekDragState}
              gridStartMinute={startMinute}
              locale={locale}
              timezone={timezone}
            />
          ) : null}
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
};

function WeekCalendarEventCard({
  dragProps,
  event,
  gridStartMinute,
  lane,
  locale,
  now,
  onPressAppointment,
  onPressBlock,
  t,
  timezone,
}: {
  readonly dragProps?: DragProps;
  readonly event: WeekCalendarEvent;
  readonly gridStartMinute: number;
  readonly lane?: EventLane;
  readonly locale: SupportedLocale;
  readonly now: Date;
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
  // A dragged card fills its wrapper, which carries the lane position.
  const frame = dragProps ? null : getLanePositionStyle(lane);
  const visualState =
    event.kind === "appointment" && event.status
      ? getAppointmentVisualState(
          {
            endAt: event.endAt,
            source: event.appointment?.source,
            startAt: event.startAt,
            status: event.status,
          },
          now,
        )
      : null;
  const { locations } = useWorkspaceLocations();
  const location = findLocation(locations, event.appointment?.location_id);
  const accessibilityLabel =
    event.appointment && event.status
      ? [
          event.title,
          event.subtitle,
          location?.name,
          t(
            event.appointment.source === "public_booking"
              ? "mobile.calendarOnlineBooking"
              : "mobile.calendarManualBooking",
          ),
          shouldShowAppointmentStatus({
            source: event.appointment.source,
            status: event.status,
          })
            ? getAppointmentStatusLabel(event.status, t)
            : null,
        ]
          .filter(Boolean)
          .join(", ")
      : `${event.title}, ${event.subtitle || t("mobile.calendarBreak")}`;
  const isOnline = event.appointment?.source === "public_booking";
  // Narrow week card (owner feedback 21.12): time and name only; the place
  // is the top bar plus a short code, online bookings get a globe. The
  // service and the rest are one tap away in the booking.
  const content = (
    <>
      <Text
        numberOfLines={1}
        style={[
          styles.eventTime,
          visualState && appointmentDetailStyles[visualState],
        ]}
      >
        {formatTime(event.startAt, locale, timezone)}
      </Text>
      <Text
        // One long word ("Svetlana") ends with "…" instead of breaking mid-word.
        numberOfLines={height >= 48 && /\s/u.test(event.title.trim()) ? 2 : 1}
        style={[
          styles.eventTitle,
          visualState && appointmentTitleStyles[visualState],
          event.kind === "block" && styles.blockEventText,
        ]}
      >
        {event.title}
      </Text>
      {event.kind === "block" && height >= 48 ? (
        <Text
          numberOfLines={1}
          style={[styles.eventSubtitle, styles.blockEventText]}
        >
          {event.subtitle || t("mobile.personalBlocks")}
        </Text>
      ) : null}
      {event.kind === "appointment" &&
      height >= 36 &&
      (location || isOnline) ? (
        <View style={styles.eventFooter}>
          <Text
            numberOfLines={1}
            style={[
              styles.eventPlaceCode,
              location && { color: getLocationColorValue(location.color) },
            ]}
          >
            {location ? getLocationCode(location.name) : ""}
          </Text>
          {isOnline ? (
            <MaterialCommunityIcons
              color={colors.scheduleOnline}
              name="web"
              size={11}
            />
          ) : null}
        </View>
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
            frame,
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
        style={[styles.event, styles.blockEvent, { height, top }, frame]}
      >
        {content}
      </View>
    );
  }

  if (!event.appointment || !onPressAppointment) {
    return (
      <View
        style={[
          styles.event,
          appointmentCardStyles[visualState ?? "upcoming"],
          getPlaceBarStyle(location?.color),
          { height, top },
          frame,
        ]}
      >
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
        appointmentCardStyles[visualState ?? "upcoming"],
        getPlaceBarStyle(location?.color),
        dragProps ? styles.draggableEvent : [{ height, top }, frame],
        pressed && !dragProps?.isDragging && styles.pressed,
        dragProps?.isDragging && styles.draggingEvent,
      ]}
    >
      {content}
    </Pressable>
  );
}

type WeekDragTarget = {
  readonly dayIndex: number;
  readonly minute: number;
};

type WeekDragState = WeekDragTarget & {
  readonly durationMinutes: number;
  readonly eventId: string;
  readonly title: string;
};

/** Where the lifted booking will land: the target column and time. */
function WeekDragPreview({
  columnWidth,
  days,
  drag,
  gridStartMinute,
  locale,
}: {
  readonly columnWidth: number;
  readonly days: readonly WeekCalendarDay[];
  readonly drag: WeekDragState;
  readonly gridStartMinute: number;
  readonly locale: SupportedLocale;
  readonly timezone: string;
}) {
  const day = days[drag.dayIndex];
  const top = Math.max(
    ((drag.minute - gridStartMinute) / 30) * WEEK_CALENDAR_VISIBLE_SLOT_HEIGHT,
    0,
  );
  const height = Math.max(
    (drag.durationMinutes / 30) * WEEK_CALENDAR_VISIBLE_SLOT_HEIGHT - 2,
    22,
  );

  return (
    <View
      pointerEvents="none"
      style={[
        styles.dragPreview,
        {
          height,
          left: drag.dayIndex * columnWidth + 1,
          top,
          width: Math.max(columnWidth - 2, 0),
        },
      ]}
    >
      <Text numberOfLines={1} style={styles.dragPreviewTime}>
        {day
          ? `${formatWeekday(day.date, locale)} ${formatTimelineTime(drag.minute)}`
          : formatTimelineTime(drag.minute)}
      </Text>
      <Text numberOfLines={2} style={styles.dragPreviewTitle}>
        {drag.title}
      </Text>
    </View>
  );
}

/**
 * Long press lifts a booking; moving the finger then picks another day or
 * time in the week, and releasing opens the reschedule confirmation.
 *
 * The card's Pressable owns the touch until the long press fires. After that
 * this wrapper captures the next move and keeps the touch until release. The
 * wrapper keeps its size and z-order the whole time (see WeekCalendar).
 */
function DraggableAppointment({
  children,
  columnWidth,
  dayIndex,
  days,
  event,
  gridEndMinute,
  gridStartMinute,
  lane,
  onDragEnd,
  onDragMove,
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
  readonly lane?: EventLane;
  readonly locale: SupportedLocale;
  readonly onDragEnd: () => void;
  readonly onDragMove: (target: WeekDragTarget) => void;
  readonly onDragStart: (
    target: WeekDragTarget & { durationMinutes: number; title: string },
  ) => void;
  readonly onDrop: (date: string, minute: number) => void;
  readonly timezone: string;
}) {
  const startMinute = getLocalMinutes(event.startAt, timezone);
  const durationMinutes = Math.max(
    getLocalMinutes(event.endAt, timezone) - startMinute,
    WEEK_DRAG_STEP_MINUTES,
  );
  const top = Math.max(
    ((startMinute - gridStartMinute) / 30) * WEEK_CALENDAR_VISIBLE_SLOT_HEIGHT,
    0,
  );
  const height = Math.max(
    (Math.max(durationMinutes, 30) / 30) * WEEK_CALENDAR_VISIBLE_SLOT_HEIGHT -
      2,
    22,
  );
  const dragging = useRef(false);
  const granted = useRef(false);
  const target = useRef<WeekDragTarget | null>(null);
  const [isDragging, setDragging] = useState(false);
  const latest = useRef({
    columnWidth,
    dayIndex,
    days,
    durationMinutes,
    gridEndMinute,
    gridStartMinute,
    onDragEnd,
    onDragMove,
    onDragStart,
    onDrop,
    startMinute,
    title: event.title,
  });
  latest.current = {
    columnWidth,
    dayIndex,
    days,
    durationMinutes,
    gridEndMinute,
    gridStartMinute,
    onDragEnd,
    onDragMove,
    onDragStart,
    onDrop,
    startMinute,
    title: event.title,
  };

  function finish(drop: boolean) {
    if (!dragging.current) return;
    const result = target.current;
    dragging.current = false;
    granted.current = false;
    target.current = null;
    setDragging(false);
    const {
      dayIndex: from,
      days: week,
      onDragEnd: end,
      onDrop: dropAt,
      startMinute: originalMinute,
    } = latest.current;
    end();
    if (!drop || !result) return;
    const day = week[result.dayIndex];
    if (
      !day ||
      (result.dayIndex === from && result.minute === originalMinute)
    ) {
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
          const current = latest.current;
          const next = getWeekDragTarget({
            columnWidth: current.columnWidth,
            dayCount: current.days.length,
            dx: gesture.dx,
            dy: gesture.dy,
            durationMinutes: current.durationMinutes,
            fromDayIndex: current.dayIndex,
            gridEndMinute: current.gridEndMinute,
            gridStartMinute: current.gridStartMinute,
            startMinute: current.startMinute,
          });
          const previous = target.current;
          if (
            previous?.dayIndex !== next.dayIndex ||
            previous.minute !== next.minute
          ) {
            target.current = next;
            current.onDragMove(next);
          }
        },
        onPanResponderRelease: () => finish(true),
        onPanResponderTerminate: () => finish(false),
        onPanResponderTerminationRequest: () => false,
        // Keeps native views (the page scroll) from taking this touch.
        onShouldBlockNativeResponder: () => true,
      }),
    [],
  );

  return (
    <View
      {...responder.panHandlers}
      style={[
        styles.draggableWrapper,
        { height, top },
        getLanePositionStyle(lane),
      ]}
    >
      {children({
        isDragging,
        onLongPress: () => {
          const current = latest.current;
          const start = {
            dayIndex: current.dayIndex,
            minute: current.startMinute,
          };
          dragging.current = true;
          granted.current = false;
          target.current = start;
          setDragging(true);
          current.onDragStart({
            ...start,
            durationMinutes: current.durationMinutes,
            title: current.title,
          });
        },
        onPressOut: () => {
          // A long press released without moving ends the drag. When the
          // drag takes over the touch, the grant follows this press out.
          setTimeout(() => {
            if (dragging.current && !granted.current) finish(false);
          }, 80);
        },
      })}
    </View>
  );
}

/** The current time, refreshed every minute so card colours follow the clock. */
function useMinuteClock(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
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

export type WeekPendingMove = {
  readonly appointmentId: string;
  readonly startsAt: string;
};

/** The pending move drawn like a lifted card at its new day and time. */
function getPendingPreview(
  pendingMove: WeekPendingMove | null | undefined,
  days: readonly WeekCalendarDay[],
  timezone: string,
): WeekDragState | null {
  if (!pendingMove) return null;
  const dayIndex = days.findIndex(
    (day) => day.date === getLocalDate(pendingMove.startsAt, timezone),
  );
  const event = days
    .flatMap((day) => day.events)
    .find((item) => item.id === pendingMove.appointmentId);
  if (dayIndex < 0 || !event) return null;
  const startMinute = getLocalMinutes(event.startAt, timezone);
  return {
    dayIndex,
    durationMinutes: Math.max(
      getLocalMinutes(event.endAt, timezone) - startMinute,
      WEEK_DRAG_STEP_MINUTES,
    ),
    eventId: event.id,
    minute: getLocalMinutes(pendingMove.startsAt, timezone),
    title: event.title,
  };
}

function getLocalDate(value: string, timezone: string): string {
  return getDateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: timezone,
    year: "numeric",
  }).format(new Date(value));
}

/** Overlapping cards: later lanes shift right and sit on top. */
function getLanePositionStyle(lane: EventLane | undefined): ViewStyle {
  if (!lane || lane.laneCount <= 1) return styles.eventFullWidth;
  const { leftPercent, widthPercent } = getLaneFrame(lane);
  return {
    borderLeftColor: colors.surface,
    borderLeftWidth: lane.lane > 0 ? 1 : 0,
    left: `${leftPercent}%`,
    width: `${widthPercent}%`,
  };
}

const styles = StyleSheet.create({
  blockEvent: {
    backgroundColor: colors.dangerSoft,
    borderTopColor: colors.danger,
  },
  blockEventText: { color: colors.danger },
  closedColumn: { backgroundColor: colors.canvas },
  dayHeaderColumns: { flex: 1, flexDirection: "row", minWidth: 0 },
  dragPreview: {
    backgroundColor: colors.selectedFill,
    borderRadius: 4,
    elevation: 6,
    overflow: "hidden",
    paddingHorizontal: 3,
    paddingVertical: 2,
    position: "absolute",
    shadowColor: "#000",
    shadowOffset: { height: 3, width: 0 },
    shadowOpacity: 0.28,
    shadowRadius: 6,
  },
  dragPreviewTime: {
    color: colors.actionText,
    fontSize: 10,
    fontWeight: "700",
    lineHeight: 12,
  },
  dragPreviewTitle: {
    color: colors.actionText,
    fontSize: 11,
    lineHeight: 13,
  },
  draggableEvent: { bottom: 0, left: 0, right: 0, top: 0 },
  draggableWrapper: { position: "absolute" },
  // The booking stays in place, faded, while its copy shows the new time.
  draggingEvent: { opacity: 0.35 },
  event: {
    borderRadius: 4,
    borderTopWidth: 4,
    overflow: "hidden",
    paddingHorizontal: 2,
    paddingVertical: 0,
    position: "absolute",
  },
  eventFullWidth: { left: 1, right: 1 },
  eventFooter: {
    alignItems: "center",
    bottom: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    left: 2,
    position: "absolute",
    right: 2,
  },
  eventPlaceCode: { fontSize: 9, fontWeight: "700", lineHeight: 11 },
  eventSubtitle: { color: colors.secondaryText, fontSize: 9, lineHeight: 11 },
  eventTime: { color: colors.secondaryText, fontSize: 10, lineHeight: 11 },
  eventTitle: {
    color: colors.primaryText,
    fontSize: 10,
    fontWeight: "700",
    lineHeight: 12,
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
    fontSize: 10,
    lineHeight: 12,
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
