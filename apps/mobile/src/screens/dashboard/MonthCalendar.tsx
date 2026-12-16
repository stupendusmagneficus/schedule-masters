import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import type { SupportedLocale } from "@schedule-app/i18n";
import { formatDate } from "@schedule-app/i18n";
import {
  memo,
  type ReactNode,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ActionButton } from "../../components/ActionButton";
import { BottomSheet } from "../../components/BottomSheet";
import { getCalendarWorkloadLevel } from "../../features/calendar/calendarWorkload";
import type { MonthCalendarDay } from "../../features/calendar/monthCalendar";
import {
  getCalendarMonth,
  shiftCalendarMonth,
} from "../../features/calendar/monthWindow";
import type { CalendarMonthEntry } from "../../features/calendar/useCalendarMonthWindow";
import { colors, radii } from "../../theme/tokens";
import { typography } from "../../theme/typography";
import { CalendarWorkloadLegend } from "./CalendarWorkloadLegend";
import type { DashboardTabProps } from "./types";

// Day cells reach this far into the page padding so seven 44 pt targets fit
// on 320 pt screens.
const GRID_BLEED = 11;
// A horizontal swipe this long over the grid turns the month.
const SWIPE_DISTANCE = 48;

type MonthItem = CalendarMonthEntry & {
  readonly days: readonly MonthCalendarDay[];
};

type MonthCalendarProps = {
  readonly months: readonly MonthItem[];
  readonly loadPrevious: () => void;
  readonly loadNext: () => void;
  readonly locale: SupportedLocale;
  /** The selected day; the month opens on its month. */
  readonly selectedDate: string;
  /** Summary of the selected day, shown under the grid outside selection. */
  readonly dayCard?: ReactNode;
  readonly selectionMode: boolean;
  readonly selectedDates: readonly string[];
  readonly closedDateCount: number;
  readonly openDateCount: number;
  readonly isBulkSaving: boolean;
  readonly selectionEnabled: boolean;
  readonly processedDates: readonly string[];
  readonly onSelectDate: (date: string) => void;
  readonly onToggleDate: (date: string) => void;
  readonly onStartSelection: () => void;
  readonly onCancelSelection: () => void;
  readonly onConfigureSelectedDates: () => void;
  readonly onCloseOpenDates: () => void;
  readonly onRepeatWeekly: () => void;
  readonly t: DashboardTabProps["t"];
};

/**
 * One month per screen: arrows or a horizontal swipe turn the month, a tap
 * selects a day and shows its summary card, and "Configure several days"
 * switches the same grid to multi-select: a compact bar at the bottom shows
 * the count and opens the actions in a sheet.
 */
export function MonthCalendar({
  months,
  loadPrevious,
  loadNext,
  locale,
  selectedDate,
  dayCard,
  selectionMode,
  selectedDates,
  closedDateCount,
  openDateCount,
  isBulkSaving,
  selectionEnabled,
  processedDates,
  onSelectDate,
  onToggleDate,
  onStartSelection,
  onCancelSelection,
  onConfigureSelectedDates,
  onCloseOpenDates,
  onRepeatWeekly,
  t,
}: MonthCalendarProps) {
  const [shownMonth, setShownMonth] = useState(() =>
    getCalendarMonth(selectedDate),
  );
  // Follow the selected day when it moves to another month (a tap on an
  // outside day, or "today" elsewhere).
  const selectedMonth = getCalendarMonth(selectedDate);
  const [followedMonth, setFollowedMonth] = useState(selectedMonth);
  if (followedMonth !== selectedMonth) {
    setFollowedMonth(selectedMonth);
    setShownMonth(selectedMonth);
  }
  const monthIndex = months.findIndex((item) => item.month === shownMonth);
  const item = monthIndex >= 0 ? months[monthIndex] : undefined;
  const monthsRef = useRef(months);
  monthsRef.current = months;
  const turnMonth = useCallback(
    (offset: number) => {
      setShownMonth((current) => {
        const next = shiftCalendarMonth(current, offset);
        const list = monthsRef.current;
        const index = list.findIndex((entry) => entry.month === next);
        if (offset > 0 && (index < 0 || index >= list.length - 2)) loadNext();
        if (offset < 0 && (index < 0 || index <= 1)) loadPrevious();
        return next;
      });
    },
    [loadNext, loadPrevious],
  );
  const turnMonthRef = useRef(turnMonth);
  turnMonthRef.current = turnMonth;
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) =>
          Math.abs(gesture.dx) > 16 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
        onPanResponderRelease: (_event, gesture) => {
          if (gesture.dx <= -SWIPE_DISTANCE) turnMonthRef.current(1);
          else if (gesture.dx >= SWIPE_DISTANCE) turnMonthRef.current(-1);
        },
      }),
    [],
  );
  const [actionsVisible, setActionsVisible] = useState(false);
  // The chosen action opens its own native modal. iOS cannot present it
  // while the actions sheet is still being dismissed, so run it afterwards.
  const pendingAction = useRef<(() => void) | null>(null);
  const chooseAction = (action: () => void) => {
    pendingAction.current = action;
    setActionsVisible(false);
  };
  const runPendingAction = () => {
    const action = pendingAction.current;
    pendingAction.current = null;
    action?.();
  };
  const selectedDateSet = useMemo(
    () => new Set(selectedDates),
    [selectedDates],
  );
  const monthLabel = formatDate(
    new Date(`${shownMonth}-15T12:00:00.000Z`),
    locale,
    { month: "long", timeZone: "UTC", year: "numeric" },
  );

  const grid = (
    <View {...swipe.panHandlers} testID="calendar-month-grid">
      <View style={styles.monthHeading}>
        <MonthArrow
          icon="chevron-left"
          label={t("mobile.calendarPreviousMonth")}
          onPress={() => turnMonth(-1)}
        />
        <View style={styles.monthTitleRow}>
          <Text accessibilityRole="header" style={styles.monthTitle}>
            {monthLabel}
          </Text>
          {item?.hasError ? (
            <Text style={styles.error}>{t("common.error")}</Text>
          ) : !item || item.isLoading ? (
            <ActivityIndicator
              accessibilityLabel={t("common.loading")}
              color={colors.accent}
              size="small"
              testID="calendar-month-loading"
            />
          ) : null}
        </View>
        <MonthArrow
          icon="chevron-right"
          label={t("mobile.calendarNextMonth")}
          onPress={() => turnMonth(1)}
        />
      </View>
      {item ? (
        <MonthGrid
          days={item.days}
          hasData={Boolean(item.data)}
          locale={locale}
          onSelectDate={onSelectDate}
          onToggleDate={onToggleDate}
          selectionMode={selectionMode}
          selectedKey={item.days
            .filter((day) => selectedDateSet.has(day.date))
            .map((day) => day.date)
            .join(",")}
          t={t}
        />
      ) : (
        <View style={styles.gridPlaceholder} />
      )}
    </View>
  );

  if (selectionMode) {
    const hasSelection = selectedDates.length > 0;
    return (
      <View style={styles.root}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {grid}
        </ScrollView>
        {/* One compact row, so the grid keeps the screen on small phones; the
            actions open in a sheet. */}
        <View style={styles.selectionBar} testID="calendar-selection-bar">
          <View style={styles.selectionSummary}>
            <Text
              accessibilityLiveRegion="polite"
              numberOfLines={2}
              style={styles.selectionCount}
            >
              {hasSelection
                ? t("mobile.calendarSelectedDatesCount").replace(
                    "{count}",
                    String(selectedDates.length),
                  )
                : t("mobile.calendarSelectionPrompt")}
            </Text>
            {processedDates.length ? (
              <Text numberOfLines={2} style={styles.processedDates}>
                {t("mobile.calendarBulkAppliedDates").replace(
                  "{dates}",
                  formatDates(processedDates, locale),
                )}
              </Text>
            ) : null}
          </View>
          <ActionButton
            disabled={isBulkSaving}
            label={t("common.cancel")}
            accessibilityLabel={t("mobile.calendarCancelSelection")}
            onPress={onCancelSelection}
            size="compact"
            variant="neutral"
          />
          <ActionButton
            disabled={!hasSelection || isBulkSaving}
            label={t("mobile.calendarSelectionActions")}
            onPress={() => setActionsVisible(true)}
            size="compact"
            variant="primary"
          />
        </View>
        <BottomSheet
          closeLabel={t("common.cancel")}
          onClose={() => setActionsVisible(false)}
          onDismissed={runPendingAction}
          title={t("mobile.calendarSelectedDatesCount").replace(
            "{count}",
            String(selectedDates.length),
          )}
          visible={actionsVisible && hasSelection}
        >
          <View style={styles.actionsSheet}>
            <Text style={styles.selectionHint}>
              {t("mobile.calendarSelectionHint")}
            </Text>
            <ActionButton
              disabled={isBulkSaving}
              label={t(
                closedDateCount > 0 && openDateCount === 0
                  ? "mobile.calendarOpenAndSetSelectedDates"
                  : openDateCount > 0 && closedDateCount === 0
                    ? "mobile.calendarChangeSelectedDateHours"
                    : "mobile.calendarSetSelectedDatesHours",
              ).replace("{count}", String(selectedDates.length))}
              onPress={() => chooseAction(onConfigureSelectedDates)}
              variant="primary"
            />
            {openDateCount > 0 ? (
              <ActionButton
                disabled={isBulkSaving}
                label={t("mobile.calendarCloseOpenDays").replace(
                  "{count}",
                  String(openDateCount),
                )}
                onPress={() => chooseAction(onCloseOpenDates)}
                variant="destructive"
              />
            ) : null}
            <ActionButton
              disabled={isBulkSaving}
              label={t("mobile.calendarWeeklyAction")}
              onPress={() => chooseAction(onRepeatWeekly)}
              variant="secondary"
            />
          </View>
        </BottomSheet>
      </View>
    );
  }

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.scrollContent}
      style={styles.root}
    >
      {grid}
      <View style={styles.monthToolbar}>
        <View style={styles.legend}>
          <CalendarWorkloadLegend t={t} />
        </View>
        <ActionButton
          disabled={!selectionEnabled}
          label={t("mobile.calendarSelectDays")}
          onPress={onStartSelection}
          size="compact"
          variant="secondary"
        />
      </View>
      {dayCard}
    </ScrollView>
  );
}

function MonthArrow({
  icon,
  label,
  onPress,
}: {
  readonly icon: "chevron-left" | "chevron-right";
  readonly label: string;
  readonly onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [styles.monthArrow, pressed && styles.pressed]}
    >
      <MaterialCommunityIcons
        color={colors.primaryText}
        name={icon}
        size={24}
      />
    </Pressable>
  );
}

const MonthGrid = memo(function MonthGrid({
  days,
  hasData,
  locale,
  onSelectDate,
  onToggleDate,
  selectionMode,
  selectedKey,
  t,
}: {
  readonly days: readonly MonthCalendarDay[];
  readonly hasData: boolean;
  readonly locale: SupportedLocale;
  readonly onSelectDate: (date: string) => void;
  readonly onToggleDate: (date: string) => void;
  readonly selectionMode: boolean;
  /** Comma-separated selected dates of this grid (a string keeps memo cheap). */
  readonly selectedKey: string;
  readonly t: MonthCalendarProps["t"];
}) {
  const selectedDates = selectedKey ? selectedKey.split(",") : [];
  const weekdays = days.slice(0, 7);
  // Drop trailing weeks that hold only next month's days.
  const visibleDays = days.filter(
    (_day, index) =>
      index < 35 || days.slice(35).some((day) => day.isCurrentMonth),
  );

  return (
    <View style={styles.monthRow}>
      <View style={styles.weekdayRow}>
        {weekdays.map((day) => (
          <Text key={day.date} style={styles.weekday}>
            {formatDate(new Date(`${day.date}T12:00:00.000Z`), locale, {
              timeZone: "UTC",
              weekday: "short",
            }).replace(/\.$/, "")}
          </Text>
        ))}
      </View>
      <View style={styles.monthGrid}>
        {visibleDays.map((day) => {
          const isMultiSelected = selectedDates.includes(day.date);
          const isDisabled = selectionMode && !hasData;
          const isStrongSelection =
            (day.isSelected && !selectionMode) ||
            (selectionMode && isMultiSelected);
          const dotCount =
            day.bookingCount > 0 ? getWorkloadDotCount(day.workloadPercent) : 0;
          const dotColor = isStrongSelection
            ? colors.actionText
            : getWorkloadColor(day.workloadPercent);
          return (
            <Pressable
              accessibilityLabel={getDayAccessibilityLabel(day, locale, t)}
              accessibilityRole="button"
              accessibilityState={{
                disabled: isDisabled,
                selected: selectionMode ? isMultiSelected : day.isSelected,
              }}
              disabled={isDisabled}
              key={day.date}
              onPress={() =>
                selectionMode ? onToggleDate(day.date) : onSelectDate(day.date)
              }
              testID={`calendar-month-day-${day.date}`}
              style={({ pressed }) => [
                styles.dayCell,
                !day.isCurrentMonth && styles.outsideDay,
                isDisabled && styles.disabledDay,
                pressed && styles.pressed,
              ]}
            >
              <View
                style={[
                  styles.dayCircle,
                  day.isClosed && styles.closedDay,
                  day.isToday && styles.todayDay,
                  isStrongSelection && styles.selectedDay,
                ]}
              >
                <Text
                  style={[
                    styles.dayNumber,
                    !day.isCurrentMonth && styles.outsideDayText,
                    day.isToday && styles.todayDayText,
                    isStrongSelection && styles.selectedDayText,
                  ]}
                >
                  {Number(day.date.slice(-2))}
                </Text>
                <View accessibilityElementsHidden style={styles.indicators}>
                  {day.isClosed ? (
                    <Text
                      style={[
                        styles.closedIndicator,
                        isStrongSelection && styles.selectedIndicator,
                      ]}
                    >
                      ×
                    </Text>
                  ) : (
                    Array.from({ length: dotCount }, (_, index) => (
                      <View
                        // biome-ignore lint/suspicious/noArrayIndexKey: dots have no identity
                        key={index}
                        style={[styles.loadDot, { backgroundColor: dotColor }]}
                      />
                    ))
                  )}
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
});

/** Load shown as 1–3 dots, so it reads without relying on colour. */
function getWorkloadDotCount(workloadPercent: number | null): number {
  switch (getCalendarWorkloadLevel(workloadPercent)) {
    case "high":
      return 3;
    case "medium":
      return 2;
    default:
      return 1;
  }
}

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

function getDayAccessibilityLabel(
  day: MonthCalendarDay,
  locale: SupportedLocale,
  t: MonthCalendarProps["t"],
) {
  const parts = [
    formatDate(new Date(`${day.date}T12:00:00.000Z`), locale, {
      day: "numeric",
      month: "long",
      timeZone: "UTC",
      year: "numeric",
    }),
    day.isToday ? t("mobile.today") : "",
    day.isClosed ? t("mobile.calendarClosed") : "",
    day.bookingCount
      ? `${day.bookingCount} ${t("mobile.monthBookings")}`
      : t("mobile.monthNoBookings"),
    day.blockCount ? `${day.blockCount} ${t("mobile.monthBlocks")}` : "",
    day.workloadPercent !== null
      ? `${day.workloadPercent}% ${t("mobile.calendarWorkload")}`
      : "",
  ];
  return parts.filter(Boolean).join(", ");
}

function formatDates(dates: readonly string[], locale: SupportedLocale) {
  return dates
    .map((date) =>
      formatDate(new Date(`${date}T12:00:00.000Z`), locale, {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
        year: "numeric",
      }),
    )
    .join(", ");
}

const styles = StyleSheet.create({
  actionsSheet: { gap: 12, padding: 20 },
  closedDay: { backgroundColor: colors.subtleSurface },
  closedIndicator: {
    color: colors.secondaryText,
    fontSize: 10,
    fontWeight: "700",
    lineHeight: 12,
  },
  dayCell: {
    alignItems: "center",
    height: 48,
    justifyContent: "center",
    width: "14.2857%",
  },
  dayCircle: {
    alignItems: "center",
    borderColor: "transparent",
    borderRadius: radii.control,
    borderWidth: 2,
    gap: 3,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  dayNumber: {
    color: colors.primaryText,
    fontSize: 15,
    fontWeight: "500",
    lineHeight: 18,
  },
  disabledDay: { opacity: 0.45 },
  error: { ...typography.caption, color: colors.danger },
  gridPlaceholder: { height: 20 + 4 + 6 * 48 },
  indicators: {
    alignItems: "center",
    flexDirection: "row",
    gap: 3,
    height: 6,
    justifyContent: "center",
  },
  loadDot: { borderRadius: 3, height: 5, width: 5 },
  monthArrow: {
    alignItems: "center",
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  monthGrid: { flexDirection: "row", flexWrap: "wrap" },
  monthHeading: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
    height: 48,
    marginBottom: 4,
  },
  monthRow: { marginHorizontal: -GRID_BLEED },
  monthTitle: {
    color: colors.primaryText,
    fontSize: 18,
    fontWeight: "800",
    lineHeight: 24,
    textTransform: "capitalize",
  },
  monthTitleRow: {
    alignItems: "center",
    flex: 1,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
  },
  legend: { flex: 1 },
  monthToolbar: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    paddingVertical: 12,
  },
  outsideDay: { opacity: 0.42 },
  outsideDayText: { color: colors.secondaryText },
  pressed: { opacity: 0.7 },
  processedDates: { ...typography.caption, color: colors.accent },
  root: { flex: 1, minHeight: 0 },
  scrollContent: { paddingBottom: 16 },
  selectedDay: { backgroundColor: colors.action, borderColor: colors.action },
  selectedDayText: { color: colors.actionText, fontWeight: "700" },
  selectedIndicator: { color: colors.actionText },
  selectionCount: { ...typography.label, color: colors.primaryText },
  selectionHint: { ...typography.caption, color: colors.secondaryText },
  selectionBar: {
    alignItems: "center",
    borderColor: colors.borderSubtle,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 8,
    paddingBottom: 4,
    paddingTop: 8,
  },
  selectionSummary: { flex: 1, gap: 2, minWidth: 0 },
  todayDay: { borderColor: colors.accent },
  todayDayText: { color: colors.accent, fontWeight: "700" },
  weekday: {
    color: colors.secondaryText,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16,
    textAlign: "center",
    width: "14.2857%",
  },
  weekdayRow: { flexDirection: "row", height: 20, marginBottom: 4 },
});
