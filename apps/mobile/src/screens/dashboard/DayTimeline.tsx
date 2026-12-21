import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import type { MessageKey } from "@schedule-app/i18n";
import {
  formatTime,
  getDateTimeFormat,
  type SupportedLocale,
} from "@schedule-app/i18n";
import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Pressable,
  type ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";

import {
  AppointmentStatusBadge,
  getAppointmentStatusLabel,
} from "../../components/AppointmentStatusBadge";
import { infoCardPadding } from "../../components/InfoCard";
import { shouldShowAppointmentStatus } from "../../features/appointments/appointmentStatusVisibility";
import type { MasterAppointment } from "../../features/appointments/manualBooking";
import type { PersonalBlock } from "../../features/availability/personalBlocks";
import { getAppointmentVisualState } from "../../features/calendar/appointmentVisualState";
import {
  type DayTimeline as DayTimelineData,
  type DayTimelineEvent,
  timelineSlotHeight,
  timelineSlotMinutes,
} from "../../features/calendar/dayTimeline";
import {
  type DayTimelineBelow,
  getDayTimelineBelow,
} from "../../features/calendar/dayTimelineBelow";
import {
  type EventLane,
  getEventLanes,
  getLaneFrame,
} from "../../features/calendar/overlapLanes";
import type { PageScrollEvents } from "../../features/calendar/pageScrollEvents";
import { useWorkspaceLocations } from "../../features/locations/WorkspaceLocationsContext";
import { findLocation } from "../../features/locations/workspaceLocations";
import { colors, radii } from "../../theme/tokens";
import { typography } from "../../theme/typography";
import {
  appointmentCardStyles,
  appointmentDetailStyles,
  appointmentTitleStyles,
  getPlaceBarStyle,
} from "./appointmentVisualStyles";
import { CalendarEventLegend } from "./CalendarEventLegend";

type DayTimelineProps = {
  readonly onPressAppointment?: (appointment: MasterAppointment) => void;
  readonly onPressBlock?: (block: PersonalBlock) => void;
  readonly onPressEmptySlot?: (minute: number) => void;
  /** Row start minute kept highlighted while its time sheet is open. */
  readonly highlightedMinute?: number | null;
  readonly isLoading?: boolean;
  readonly locale: SupportedLocale;
  /**
   * Bookings below the visible part of the day, with the page offset of the
   * nearest one, so the screen can offer a "more below" shortcut.
   */
  readonly onMoreBelowChange?: (below: DayTimelineBelow | null) => void;
  /** Page scroll position, used to find bookings below the screen. */
  readonly pageScrollEvents?: PageScrollEvents;
  /** Page scroll view; the day opens scrolled to its next booking. */
  readonly pageScrollRef?: RefObject<ScrollView | null>;
  readonly selectedDate: string;
  readonly t: (key: MessageKey) => string;
  readonly timeline: DayTimelineData;
  readonly timezone: string;
};

export function DayTimeline({
  highlightedMinute = null,
  isLoading = false,
  onPressAppointment,
  onPressBlock,
  onPressEmptySlot,
  locale,
  onMoreBelowChange,
  pageScrollEvents,
  pageScrollRef,
  selectedDate,
  t,
  timeline,
  timezone,
}: DayTimelineProps) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const intervalId = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(intervalId);
  }, []);

  const zonedNow = getZonedTime(now, timezone);
  const showCurrentTime =
    zonedNow.date === selectedDate &&
    zonedNow.minute >= timeline.startMinute &&
    zonedNow.minute < timeline.endMinute;
  const currentTimeTop =
    ((zonedNow.minute - timeline.startMinute) / timelineSlotMinutes) *
      timelineSlotHeight -
    9;
  const timelineRef = useRef<View>(null);
  // The day always opens at the top so the view switcher and date arrows
  // stay in sight; the "N more below" chip points to later bookings
  // (pilot feedback 13.12, item 7).

  // Page offset of the timeline's top edge, measured after layout.
  const timelineTop = useRef<number | null>(null);
  const lastBelow = useRef<string>("");
  const reportBelow = useCallback(() => {
    if (!onMoreBelowChange) return;
    const metrics = pageScrollEvents?.current();
    const top = timelineTop.current;
    const below =
      metrics && top !== null && metrics.viewportHeight > 0 && !isLoading
        ? getDayTimelineBelow(
            timeline,
            metrics.offsetY +
              metrics.viewportHeight -
              floatingActionClearance -
              top,
          )
        : null;
    const pageBelow = below
      ? { count: below.count, nextTop: below.nextTop + (top ?? 0) }
      : null;
    const key = pageBelow ? `${pageBelow.count}:${pageBelow.nextTop}` : "";
    if (key === lastBelow.current) return;
    lastBelow.current = key;
    onMoreBelowChange(pageBelow);
  }, [isLoading, onMoreBelowChange, pageScrollEvents, timeline]);
  const measureTimeline = useCallback(() => {
    const scrollView = pageScrollRef?.current as
      | (ScrollView & {
          getInnerViewRef?: () => Parameters<View["measureLayout"]>[0];
        })
      | null
      | undefined;
    const content = scrollView?.getInnerViewRef?.();
    const timelineView = timelineRef.current;
    if (!content || !timelineView) return;
    timelineView.measureLayout(
      content,
      (_x, y) => {
        // Events are positioned below the label inset, not the outer edge.
        timelineTop.current = y + timelineLabelInset;
        reportBelow();
      },
      () => undefined,
    );
  }, [pageScrollRef, reportBelow]);
  useEffect(() => {
    measureTimeline();
    return pageScrollEvents?.subscribe(reportBelow);
  }, [measureTimeline, pageScrollEvents, reportBelow]);
  useEffect(
    () => () => {
      onMoreBelowChange?.(null);
    },
    [onMoreBelowChange],
  );

  const currentTimeLabel = formatTime(now, locale, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
  });

  const closedNotice = (
    <View style={styles.closedState}>
      <Text style={styles.closedTitle}>{t("mobile.calendarClosed")}</Text>
      <Text style={styles.helper}>{t("mobile.calendarClosedDescription")}</Text>
    </View>
  );

  if (timeline.isClosed && timeline.events.length === 0) return closedNotice;

  const lanes = getEventLanes(timeline.events);

  return (
    <View>
      {timeline.isClosed ? (
        <View style={styles.closedNoticeAbove}>{closedNotice}</View>
      ) : null}
      <View
        accessibilityRole="list"
        onLayout={measureTimeline}
        ref={timelineRef}
        style={styles.timeline}
      >
        {timeline.slots.map((slot) =>
          slot.bookable ? (
            <Pressable
              accessibilityHint={t("mobile.calendarTapToBook")}
              accessibilityLabel={`${slot.label}, ${t("mobile.calendarTapToBook")}`}
              accessibilityRole="button"
              accessibilityState={{
                selected: highlightedMinute === slot.minute,
              }}
              key={slot.minute}
              onPress={() => onPressEmptySlot?.(slot.minute)}
              style={({ pressed }) => [
                styles.gridRow,
                ((pressed && onPressEmptySlot) ||
                  highlightedMinute === slot.minute) &&
                  styles.gridRowPressed,
              ]}
            >
              <TimeLabel minute={slot.minute} label={slot.label} />
              <View
                style={[
                  styles.gridCell,
                  slot.minute % 60 !== 0 && styles.gridCellHalfHour,
                ]}
              />
            </Pressable>
          ) : (
            <View key={slot.minute} style={styles.gridRow}>
              <TimeLabel minute={slot.minute} label={slot.label} />
              <View
                style={[
                  styles.gridCell,
                  slot.minute % 60 !== 0 && styles.gridCellHalfHour,
                  styles.gridCellOutsideHours,
                ]}
              />
            </View>
          ),
        )}
        <View pointerEvents="box-none" style={styles.eventLayer}>
          <View pointerEvents="box-none" style={styles.eventLanes}>
            {timeline.events.map((event) => (
              <TimelineEvent
                event={event}
                key={event.id}
                lane={lanes.get(event.id)}
                onPressAppointment={onPressAppointment}
                now={now}
                onPressBlock={onPressBlock}
                t={t}
                timeline={timeline}
              />
            ))}
          </View>
          {showCurrentTime ? (
            <View
              accessible
              accessibilityLabel={`${t("mobile.calendarCurrentTime")}: ${currentTimeLabel}`}
              pointerEvents="none"
              style={[styles.currentTimeIndicator, { top: currentTimeTop }]}
            >
              <Text style={styles.currentTimeLabel}>{currentTimeLabel}</Text>
              <View style={styles.currentTimeDot} />
              <View style={styles.currentTimeRule} />
            </View>
          ) : null}
        </View>
      </View>
      <CalendarEventLegend t={t} />
    </View>
  );
}

/**
 * Room above the first row: hour labels sit centred on their line, so the
 * first one would otherwise be clipped by the timeline's top edge.
 */
const timelineLabelInset = 10;

/** A booking peeking out less than this above the screen edge counts as below. */
const floatingActionClearance = 24;

// Only full hours are labelled; half-hour rows keep a lighter line so the
// day reads by hours without losing the 30-minute tap targets.
function TimeLabel({
  label,
  minute,
}: {
  readonly label: string;
  readonly minute: number;
}) {
  return (
    <View style={styles.timeColumn}>
      {minute % 60 === 0 ? <Text style={styles.timeLabel}>{label}</Text> : null}
    </View>
  );
}

function getZonedTime(date: Date, timezone: string) {
  const parts = getDateTimeFormat("en-CA", {
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
    minute: "2-digit",
    month: "2-digit",
    timeZone: timezone,
    year: "numeric",
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    minute: Number(values.hour) * 60 + Number(values.minute),
  };
}

function TimelineEvent({
  event,
  lane,
  now,
  onPressAppointment,
  onPressBlock,
  t,
  timeline,
}: {
  readonly event: DayTimelineEvent;
  /** Place among bookings that share minutes; full width when alone. */
  readonly lane?: EventLane;
  readonly now: Date;
  readonly onPressAppointment?: (appointment: MasterAppointment) => void;
  readonly onPressBlock?: (block: PersonalBlock) => void;
  readonly t: DayTimelineProps["t"];
  readonly timeline: DayTimelineData;
}) {
  const height = Math.max(
    ((event.endMinute - event.startMinute) / timelineSlotMinutes) *
      timelineSlotHeight -
      6,
    38,
  );
  const top =
    ((event.startMinute - timeline.startMinute) / timelineSlotMinutes) *
      timelineSlotHeight +
    3;
  const frame = getLanePositionStyle(lane);
  const appointment = event.appointment;
  const visualState = appointment
    ? getAppointmentVisualState(
        {
          endAt: appointment.ends_at,
          source: appointment.source,
          startAt: appointment.starts_at,
          status: appointment.status,
        },
        now,
      )
    : null;
  const { locations } = useWorkspaceLocations();
  const location = findLocation(locations, appointment?.location_id);
  const appointmentSource = appointment
    ? t(
        appointment.source === "public_booking"
          ? "mobile.calendarOnlineBooking"
          : "mobile.calendarManualBooking",
      )
    : "";
  const content = (
    <>
      <View style={styles.eventHeader}>
        <Text
          numberOfLines={1}
          style={[
            styles.eventTitle,
            visualState && appointmentTitleStyles[visualState],
            event.kind === "block" && styles.blockEventText,
          ]}
        >
          {event.title}
        </Text>
        {appointment?.source === "public_booking" ? (
          <MaterialCommunityIcons
            accessibilityElementsHidden
            color={colors.scheduleOnline}
            importantForAccessibility="no"
            name="web"
            size={14}
          />
        ) : null}
        {appointment && shouldShowAppointmentStatus(appointment) ? (
          <AppointmentStatusBadge
            label={getAppointmentStatusLabel(appointment.status, t)}
            status={appointment.status}
          />
        ) : null}
      </View>
      <Text
        numberOfLines={1}
        style={[
          styles.eventSubtitle,
          visualState && appointmentDetailStyles[visualState],
          event.kind === "block" && styles.blockEventText,
        ]}
      >
        {event.subtitle || t("mobile.personalBlocks")}
        {location ? ` · ${location.name}` : ""}
      </Text>
    </>
  );

  if (event.kind === "block") {
    if (event.block && onPressBlock) {
      return (
        <Pressable
          accessibilityLabel={`${event.title}, ${t("mobile.personalBlockEditTitle")}`}
          accessibilityRole="button"
          onPress={() => onPressBlock(event.block as PersonalBlock)}
          style={({ pressed }) => [
            styles.event,
            styles.blockEvent,
            { height, top },
            frame,
            pressed && styles.eventPressed,
          ]}
        >
          {content}
        </Pressable>
      );
    }

    return (
      <View
        accessibilityLabel={`${event.title}, ${t("mobile.calendarBreak")}`}
        style={[styles.event, styles.blockEvent, { height, top }, frame]}
      >
        {content}
      </View>
    );
  }

  if (!appointment || !onPressAppointment) {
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
      accessibilityLabel={
        shouldShowAppointmentStatus(appointment)
          ? `${appointment.customer_name}, ${location ? `${location.name}, ` : ""}${appointmentSource}, ${getAppointmentStatusLabel(appointment.status, t)}`
          : `${appointment.customer_name}, ${location ? `${location.name}, ` : ""}${appointmentSource}`
      }
      accessibilityRole="button"
      onPress={() => onPressAppointment(appointment)}
      style={({ pressed }) => [
        styles.event,
        appointmentCardStyles[visualState ?? "upcoming"],
        getPlaceBarStyle(location?.color),
        { height, top },
        frame,
        pressed && styles.eventPressed,
      ]}
    >
      {content}
    </Pressable>
  );
}

function getLanePositionStyle(lane: EventLane | undefined): ViewStyle {
  if (!lane || lane.laneCount <= 1) return styles.eventFullWidth;
  const { leftPercent, widthPercent } = getLaneFrame(lane);
  return {
    // A thin gap in the card colour keeps the upper card's edge visible.
    borderLeftColor: colors.surface,
    borderLeftWidth: lane.lane > 0 ? 2 : 0,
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
  closedState: {
    backgroundColor: colors.subtleSurface,
    borderRadius: radii.control,
    gap: 4,
    padding: 16,
  },
  closedNoticeAbove: { marginBottom: 12 },
  closedTitle: { ...typography.label, color: colors.primaryText },
  currentTimeDot: {
    backgroundColor: colors.danger,
    borderRadius: 4,
    height: 8,
    left: 54,
    position: "absolute",
    top: 5,
    width: 8,
  },
  currentTimeIndicator: {
    height: 20,
    left: infoCardPadding,
    position: "absolute",
    right: infoCardPadding,
    zIndex: 2,
  },
  currentTimeLabel: {
    ...typography.caption,
    backgroundColor: colors.danger,
    borderRadius: radii.pill,
    color: colors.inverse,
    fontWeight: "700",
    left: 0,
    overflow: "hidden",
    paddingHorizontal: 7,
    paddingVertical: 2,
    position: "absolute",
    top: 0,
  },
  currentTimeRule: {
    backgroundColor: colors.danger,
    height: 2,
    left: 58,
    position: "absolute",
    right: 0,
    top: 8,
  },
  event: {
    borderTopWidth: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    position: "absolute",
  },
  eventFullWidth: { left: 0, right: 0 },
  eventHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
    justifyContent: "space-between",
  },
  eventPressed: { opacity: 0.78 },
  eventSubtitle: { ...typography.caption, color: colors.secondaryText },
  eventTitle: {
    ...typography.label,
    color: colors.primaryText,
    flex: 1,
    fontWeight: "700",
  },
  gridCellOutsideHours: { backgroundColor: colors.subtleSurface },
  gridCell: {
    borderTopColor: colors.divider,
    borderTopWidth: StyleSheet.hairlineWidth,
    flex: 1,
  },
  gridCellHalfHour: { borderTopColor: colors.borderSubtle },
  // Rows bleed to the card edges so a pressed or selected row is highlighted
  // across the whole card width, not only inside its padding.
  gridRow: {
    flexDirection: "row",
    height: timelineSlotHeight,
    paddingHorizontal: infoCardPadding,
  },
  gridRowPressed: { backgroundColor: colors.accentSoft },
  helper: { ...typography.body, color: colors.secondaryText },
  timeColumn: { alignItems: "flex-start", width: 58 },
  // Sits on the hour line, like a ruler mark.
  timeLabel: {
    ...typography.caption,
    color: colors.secondaryText,
    marginTop: -8,
  },
  timeline: {
    marginHorizontal: -infoCardPadding,
    overflow: "hidden",
    paddingTop: timelineLabelInset,
  },
  eventLanes: {
    bottom: 0,
    left: infoCardPadding + 58,
    position: "absolute",
    right: infoCardPadding,
    top: 0,
  },
  eventLayer: {
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: timelineLabelInset,
  },
});
