import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import {
  formatAccessibleDate,
  formatCompactDate,
  formatDuration,
  formatTime,
} from "@schedule-app/i18n";
import { memo, type ReactNode, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { ActionButton } from "../../components/ActionButton";
import {
  AppointmentStatusBadge,
  getAppointmentStatusLabel,
} from "../../components/AppointmentStatusBadge";
import { CountBadge } from "../../components/CountBadge";
import { DashboardActionCard } from "../../components/DashboardActionCard";
import { DashboardPageHeader } from "../../components/DashboardPageHeader";
import { InfoCard } from "../../components/InfoCard";
import { SummaryMetrics } from "../../components/SummaryMetrics";
import type { DemoAppointment, DemoData } from "../../demo/types";
import { shouldShowAppointmentStatus } from "../../features/appointments/appointmentStatusVisibility";
import { isCustomerlessAppointment } from "../../features/appointments/customerlessAppointment";
import type { MasterAppointment } from "../../features/appointments/manualBooking";
import { getTodayCalendarDate } from "../../features/calendar/calendar";
import {
  getTodaySchedule,
  type TodayRowPhase,
} from "../../features/calendar/todayHighlights";
import {
  getVisibleCalendarAppointments,
  isCancelledAppointmentStatus,
} from "../../features/calendar/visibleAppointments";
import { formatAmountsByCurrency } from "../../features/finance/formatAmountsByCurrency";
import {
  sumExpectedRevenueByCurrency,
  sumReceivedRevenueByCurrency,
} from "../../features/finance/todayRevenue";
import { spacing } from "../../theme/spacing";
import { colors } from "../../theme/tokens";
import { typography } from "../../theme/typography";
import type { Workspace } from "../../types";
import { shouldShowBookingRequests } from "./bookingRequestsVisibility";
import { CancelledAppointmentsModal } from "./CancelledAppointmentsModal";
import { CancelledAppointmentsRow } from "./CancelledAppointmentsRow";
import type { DashboardTabProps } from "./types";

type TodayTabProps = DashboardTabProps & {
  readonly demoData?: DemoData;
  readonly masterAppointments?: readonly MasterAppointment[];
  readonly appointmentsError?: string | null;
  readonly appointmentsLoading?: boolean;
  readonly appointmentsRefreshing?: boolean;
  readonly bookingRequestCount: number | null;
  readonly bookingRequestsError: boolean;
  readonly bookingRequestsLoading: boolean;
  readonly waitingListCount: number | null;
  readonly waitingListError: boolean;
  readonly waitingListLoading: boolean;
  readonly defaultCurrency: string;
  readonly onGoToToday: () => void;
  readonly onNextDay: () => void;
  readonly onPreviousDay: () => void;
  readonly onRetryAppointments?: () => void;
  readonly onOpenBookingRequests: () => void;
  readonly onOpenWaitingList: () => void;
  readonly hasActiveServices: boolean;
  readonly onOpenFreeSlots: () => void;
  readonly onSelectAppointment?: (appointment: MasterAppointment) => void;
  readonly selectedDate: string;
  readonly workspace: Workspace;
  /** Shown under the day summary, e.g. the first-steps checklist. */
  readonly topCard?: ReactNode;
};

function TodayTabView({
  demoData,
  locale,
  masterAppointments = [],
  appointmentsError = null,
  appointmentsLoading = false,
  appointmentsRefreshing = false,
  onRetryAppointments,
  bookingRequestCount,
  bookingRequestsError,
  bookingRequestsLoading,
  waitingListCount,
  waitingListError,
  waitingListLoading,
  defaultCurrency,
  onGoToToday,
  onNextDay,
  onPreviousDay,
  onOpenBookingRequests,
  onOpenWaitingList,
  onOpenFreeSlots,
  onSelectAppointment,
  hasActiveServices,
  selectedDate,
  t,
  topCard,
  workspace,
}: TodayTabProps) {
  const selectedDateValue = new Date(`${selectedDate}T12:00:00.000Z`);
  const todayDate = getTodayCalendarDate(workspace.timezone);
  const isToday = selectedDate === todayDate;
  const isPastDate = selectedDate < todayDate;
  const showBookingRequests = shouldShowBookingRequests(
    selectedDate,
    todayDate,
  );
  const dateLabel = formatCompactDate(selectedDateValue, locale, {
    timeZone: workspace.timezone,
  });
  const demoAppointments = isToday ? (demoData?.appointments ?? []) : [];
  // Cancelled records leave the schedule; they sit behind "Cancelled · N".
  // Start order: the "now" line and the past/next labels rely on it.
  const visibleAppointments = getVisibleCalendarAppointments(
    masterAppointments,
  ).sort(
    (left, right) =>
      new Date(left.starts_at).getTime() - new Date(right.starts_at).getTime(),
  );
  const cancelledAppointments = masterAppointments.filter((appointment) =>
    isCancelledAppointmentStatus(appointment.status),
  );
  const [isCancelledVisible, setCancelledVisible] = useState(false);
  const afterCancelledDismissed = useRef<(() => void) | null>(null);
  const now = useClock(isToday);
  const receivedRevenueByCurrency = demoData
    ? {}
    : sumReceivedRevenueByCurrency(masterAppointments);
  const receivedRevenue = formatAmountsByCurrency(
    receivedRevenueByCurrency,
    locale,
    defaultCurrency,
  );
  // The morning reads "0 received" otherwise; the expected total tells the
  // master what the day should bring.
  const expectedRevenue = formatAmountsByCurrency(
    demoData
      ? {
          [defaultCurrency]: demoAppointments.reduce(
            (sum, appointment) => sum + appointment.priceAmount,
            0,
          ),
        }
      : sumExpectedRevenueByCurrency(masterAppointments),
    locale,
    defaultCurrency,
  );
  const appointmentCount = demoData
    ? demoAppointments.length
    : visibleAppointments.length;
  const summaryLoading =
    appointmentsLoading &&
    !appointmentsRefreshing &&
    masterAppointments.length === 0;
  const bookingRequestsCard =
    !demoData && showBookingRequests ? (
      <DashboardActionCard
        accessibilityLabel={
          bookingRequestCount === null
            ? t("mobile.bookingRequests")
            : bookingRequestsError
              ? `${t("mobile.bookingRequests")}: ${t("mobile.bookingRequestsLoadFailed")}`
              : `${t("mobile.bookingRequests")}: ${bookingRequestCount}`
        }
        description={
          bookingRequestsError ? (
            <View style={styles.requestError}>
              <MaterialCommunityIcons
                accessibilityElementsHidden
                color={colors.danger}
                name="alert-circle-outline"
                size={20}
              />
              <Text style={styles.requestErrorText}>
                {t("mobile.bookingRequestsLoadFailed")}
              </Text>
            </View>
          ) : (
            <Text style={styles.bookingRequestsHint}>
              {t("mobile.bookingRequestsHint")}
            </Text>
          )
        }
        onPress={onOpenBookingRequests}
        title={t("mobile.bookingRequests")}
        trailing={
          bookingRequestsLoading && bookingRequestCount === null ? (
            <ActivityIndicator color={colors.accent} />
          ) : bookingRequestsError ? null : bookingRequestCount !== null ? (
            <CountBadge count={bookingRequestCount} tone="alert" />
          ) : null
        }
      />
    ) : null;
  const hasBookingRequests = (bookingRequestCount ?? 0) > 0;
  // Past / now / next follow the clock and only make sense today.
  const schedule = isToday ? getTodaySchedule(visibleAppointments, now) : null;

  return (
    <View style={styles.content}>
      <DashboardPageHeader
        centeredTitle
        leadingAction={{
          accessibilityLabel: t("mobile.calendarPrevious"),
          icon: "arrow-left",
          onPress: onPreviousDay,
        }}
        subtitle={isToday ? dateLabel : undefined}
        subtitleAccessibilityLabel={
          isToday
            ? formatAccessibleDate(
                selectedDateValue,
                locale,
                workspace.timezone,
              )
            : undefined
        }
        subtitleAction={
          isToday
            ? undefined
            : {
                accessibilityLabel: t("mobile.today"),
                label: t("mobile.today"),
                onPress: onGoToToday,
              }
        }
        title={isToday ? t("mobile.today") : dateLabel}
        trailingAction={{
          accessibilityLabel: t("mobile.calendarNext"),
          icon: "arrow-right",
          onPress: onNextDay,
        }}
      />
      {demoData ? (
        <Text style={styles.demoLabel}>{t("mobile.demoMode")}</Text>
      ) : null}

      {summaryLoading ||
      (!appointmentsLoading && !appointmentsError) ||
      appointmentsRefreshing ||
      masterAppointments.length > 0 ||
      demoData ? (
        <SummaryMetrics
          metrics={[
            {
              id: "bookings",
              label: t("mobile.bookings"),
              value: summaryLoading ? "—" : String(appointmentCount),
            },
            {
              id: "received-revenue",
              label: t("mobile.receivedRevenue"),
              tone: "accent",
              value: summaryLoading ? "—" : receivedRevenue,
              caption: summaryLoading
                ? undefined
                : t("mobile.todayExpectedRevenue").replace(
                    "{amount}",
                    expectedRevenue,
                  ),
            },
          ]}
        />
      ) : null}

      {topCard}

      {hasBookingRequests ? bookingRequestsCard : null}

      {demoData && (
        <InfoCard style={styles.scheduleCard}>
          <ScheduleSectionHeader
            onOpenFreeSlots={onOpenFreeSlots}
            showFreeSlots={Boolean(hasActiveServices || demoData)}
            title={
              isToday ? t("mobile.todaySchedule") : t("mobile.daySchedule")
            }
            t={t}
          />
          {demoAppointments.length ? (
            <View style={styles.appointmentsList}>
              {demoAppointments.map((appointment, index) => (
                <AppointmentRow
                  appointment={appointment}
                  isNextBooking={index === 0}
                  key={appointment.id}
                  locale={locale}
                  t={t}
                />
              ))}
            </View>
          ) : (
            <Text style={styles.helper}>
              {isToday
                ? t("mobile.noBookingsToday")
                : t("mobile.noBookingsOnDay")}
            </Text>
          )}
          {!demoData && !appointmentsLoading ? (
            <CancelledAppointmentsRow
              count={cancelledAppointments.length}
              onPress={() => setCancelledVisible(true)}
              t={t}
            />
          ) : null}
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
        </InfoCard>
      )}

      {!demoData ? (
        <InfoCard style={styles.scheduleCard}>
          <ScheduleSectionHeader
            onOpenFreeSlots={onOpenFreeSlots}
            showFreeSlots={Boolean(hasActiveServices)}
            title={
              isToday ? t("mobile.todaySchedule") : t("mobile.daySchedule")
            }
            isLoading={appointmentsRefreshing}
            t={t}
          />
          {appointmentsLoading && !appointmentsRefreshing ? (
            <View accessibilityLiveRegion="polite" style={styles.state}>
              <ActivityIndicator color={colors.accent} />
              <Text style={styles.helper}>{t("common.loading")}</Text>
            </View>
          ) : appointmentsError && masterAppointments.length === 0 ? (
            <View style={styles.retryState}>
              <Text style={styles.error}>{t("mobile.todayLoadFailed")}</Text>
              <ActionButton
                label={t("mobile.todayRetry")}
                onPress={() => onRetryAppointments?.()}
                size="compact"
                style={styles.retryButton}
                variant="quiet"
              />
            </View>
          ) : visibleAppointments.length ? (
            <View style={styles.appointmentsList}>
              {schedule && schedule.behindCount > 0 ? (
                <Text style={styles.scheduleSummary}>
                  {t("mobile.todayProgress")
                    .replace("{done}", String(schedule.behindCount))
                    .replace("{total}", String(visibleAppointments.length))
                    .replace(
                      "{left}",
                      String(visibleAppointments.length - schedule.behindCount),
                    )}
                </Text>
              ) : null}
              {visibleAppointments.map((appointment, index) => (
                <View key={appointment.id}>
                  {schedule?.nowLineIndex === index ? (
                    <NowLine
                      label={formatTime(now, locale, {
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: workspace.timezone,
                      })}
                    />
                  ) : null}
                  <MasterAppointmentRow
                    appointment={appointment}
                    locale={locale}
                    minutesToNext={schedule?.minutesToNext ?? null}
                    onPress={() => onSelectAppointment?.(appointment)}
                    phase={schedule?.phases.get(appointment.id) ?? null}
                    progress={schedule?.progress.get(appointment.id) ?? null}
                    t={t}
                    timezone={workspace.timezone}
                  />
                </View>
              ))}
              {appointmentsError ? (
                <View style={styles.inlineRetryState}>
                  <Text style={styles.error}>
                    {t("mobile.todayLoadFailed")}
                  </Text>
                  <ActionButton
                    label={t("mobile.todayRetry")}
                    onPress={() => onRetryAppointments?.()}
                    size="compact"
                    variant="quiet"
                  />
                </View>
              ) : null}
            </View>
          ) : (
            <Text style={styles.helper}>
              {isToday
                ? t("mobile.noBookingsToday")
                : t("mobile.noBookingsOnDay")}
            </Text>
          )}
        </InfoCard>
      ) : null}

      {!hasBookingRequests ? bookingRequestsCard : null}

      {!demoData && !isPastDate ? (
        <DashboardActionCard
          accessibilityLabel={
            waitingListCount === null
              ? t("mobile.waitingList")
              : `${t("mobile.waitingList")}: ${waitingListCount}`
          }
          description={
            waitingListError ? (
              <View style={styles.requestError}>
                <MaterialCommunityIcons
                  accessibilityElementsHidden
                  color={colors.danger}
                  name="alert-circle-outline"
                  size={20}
                />
                <Text style={styles.requestErrorText}>{t("common.error")}</Text>
              </View>
            ) : undefined
          }
          onPress={onOpenWaitingList}
          title={t("mobile.waitingList")}
          trailing={
            waitingListLoading && waitingListCount === null ? (
              <ActivityIndicator color={colors.accent} />
            ) : waitingListCount !== null ? (
              <CountBadge count={waitingListCount} tone="info" />
            ) : null
          }
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.section },
  demoLabel: {
    ...typography.caption,
    alignSelf: "flex-start",
    backgroundColor: colors.accentSoft,
    borderRadius: 999,
    color: colors.secondaryText,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  helper: { ...typography.body, color: colors.secondaryText },
  error: { ...typography.body, color: colors.danger },
  retryButton: { alignSelf: "flex-start", marginLeft: -10, marginTop: -8 },
  retryState: { alignItems: "flex-start", gap: 4 },
  inlineRetryState: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.compact,
  },
  state: { alignItems: "center", flexDirection: "row", gap: 10 },
  nextLabel: { ...typography.caption, color: colors.accent, fontWeight: "700" },
  pressed: { opacity: 0.78 },
  sectionTitle: { color: colors.primaryText, ...typography.section },
  serviceName: {
    ...typography.body,
    color: colors.primaryText,
    fontWeight: "600",
  },
  appointmentsList: { gap: 12 },
  bookingRequestsHint: { ...typography.caption, color: colors.secondaryText },
  requestError: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
    maxWidth: "100%",
    minWidth: 0,
  },
  requestErrorText: {
    ...typography.caption,
    color: colors.danger,
    flexShrink: 1,
    fontWeight: "700",
    textAlign: "left",
  },
  scheduleCard: { marginTop: 8 },
  scheduleHeader: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.compact,
    justifyContent: "space-between",
    marginBottom: 10,
  },
  scheduleTitle: { flexShrink: 1 },
  freeSlotsLink: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 4,
  },
  freeSlotsText: {
    ...typography.label,
    color: colors.accent,
    fontWeight: "700",
  },
  freeSlotsPressed: { opacity: 0.72 },
  appointmentDetails: { flex: 1, gap: 2 },
  appointmentRow: {
    alignItems: "center",
    borderRadius: 12,
    flexDirection: "row",
    gap: 12,
    marginHorizontal: -10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  // Visits behind the master fade back so what is ahead stands out.
  appointmentRowBehind: { opacity: 0.55 },
  appointmentRowCurrent: {
    backgroundColor: colors.accentSoft,
    borderLeftColor: colors.accent,
    borderLeftWidth: 3,
    paddingLeft: 7,
  },
  closeChip: {
    backgroundColor: colors.pendingSoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  closeChipText: {
    ...typography.caption,
    color: colors.pendingText,
    fontWeight: "700",
  },
  doneMark: { alignItems: "center", flexDirection: "row", gap: 2 },
  doneText: { ...typography.caption, color: colors.secondaryText },
  endTime: { ...typography.caption, color: colors.secondaryText },
  nowDot: {
    backgroundColor: colors.accent,
    borderRadius: 4,
    height: 8,
    width: 8,
  },
  nowLabel: { ...typography.caption, color: colors.accent, fontWeight: "700" },
  nowLine: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
    marginBottom: 6,
  },
  nowRule: {
    backgroundColor: colors.accent,
    borderRadius: 1,
    flex: 1,
    height: 2,
  },
  progressFill: { backgroundColor: colors.accent, height: 3 },
  progressTrack: {
    backgroundColor: colors.borderSubtle,
    borderRadius: 2,
    height: 3,
    marginTop: 6,
    overflow: "hidden",
  },
  scheduleSummary: {
    ...typography.caption,
    color: colors.secondaryText,
    marginTop: -4,
  },
  startTime: {
    ...typography.label,
    color: colors.primaryText,
    fontVariant: ["tabular-nums"],
    fontWeight: "700",
  },
  timeColumn: { width: 48 },
  unclosedLabel: { color: colors.pendingText },
  avatar: {
    alignItems: "center",
    backgroundColor: colors.accentSoft,
    borderRadius: 999,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  avatarText: {
    ...typography.caption,
    color: colors.primaryText,
    fontWeight: "700",
  },
});

function ScheduleSectionHeader({
  isLoading = false,
  onOpenFreeSlots,
  showFreeSlots,
  title,
  t,
}: {
  readonly isLoading?: boolean;
  readonly onOpenFreeSlots: () => void;
  readonly showFreeSlots: boolean;
  readonly title: string;
  readonly t: TodayTabProps["t"];
}) {
  return (
    <View style={styles.scheduleHeader}>
      <Text style={[styles.sectionTitle, styles.scheduleTitle]}>{title}</Text>
      {isLoading ? (
        <ActivityIndicator color={colors.accent} size="small" />
      ) : null}
      {showFreeSlots ? (
        <Pressable
          accessibilityLabel={t("mobile.freeSlots")}
          accessibilityRole="button"
          onPress={onOpenFreeSlots}
          style={({ pressed }) => [
            styles.freeSlotsLink,
            pressed && styles.freeSlotsPressed,
          ]}
        >
          <MaterialCommunityIcons
            color={colors.accent}
            name="calendar-search"
            size={18}
          />
          <Text style={styles.freeSlotsText}>{t("mobile.freeSlots")}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function AppointmentRow({
  appointment,
  isNextBooking = false,
  locale,
  t,
}: {
  readonly appointment: DemoAppointment;
  readonly isNextBooking?: boolean;
  readonly locale: TodayTabProps["locale"];
  readonly t: TodayTabProps["t"];
}) {
  const statusLabel =
    appointment.status === "confirmed"
      ? t("mobile.confirmed")
      : t("mobile.pending");

  return (
    <View style={styles.appointmentRow}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{appointment.initials}</Text>
      </View>
      <View style={styles.appointmentDetails}>
        {isNextBooking ? (
          <Text style={styles.nextLabel}>{t("mobile.nextBooking")}</Text>
        ) : null}
        <Text style={styles.serviceName}>{appointment.clientName}</Text>
        <Text style={styles.helper}>
          {appointment.startsAt} · {appointment.serviceName} ·{" "}
          {formatDuration(appointment.durationMinutes, locale)}
        </Text>
      </View>
      <AppointmentStatusBadge label={statusLabel} status={appointment.status} />
    </View>
  );
}

function NowLine({ label }: { readonly label: string }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.nowLine}
    >
      <View style={styles.nowDot} />
      <Text style={styles.nowLabel}>{label}</Text>
      <View style={styles.nowRule} />
    </View>
  );
}

function MasterAppointmentRow({
  appointment,
  locale,
  minutesToNext,
  onPress,
  phase,
  progress,
  t,
  timezone,
}: {
  readonly appointment: MasterAppointment;
  readonly locale: TodayTabProps["locale"];
  readonly minutesToNext: number | null;
  readonly onPress?: () => void;
  /** Null on other days: no past/now/next there. */
  readonly phase: TodayRowPhase | null;
  readonly progress: number | null;
  readonly t: TodayTabProps["t"];
  readonly timezone: string;
}) {
  const status = appointment.status;
  const statusLabel = getAppointmentStatusLabel(status, t);
  const timeOptions = {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
  } as const;
  const startTime = formatTime(
    new Date(appointment.starts_at),
    locale,
    timeOptions,
  );
  const endTime = formatTime(
    new Date(appointment.ends_at),
    locale,
    timeOptions,
  );
  const isBehind = phase === "done" || phase === "past";
  const label =
    phase === "current"
      ? t("mobile.todayNowUntil").replace("{time}", endTime)
      : phase === "next" && minutesToNext !== null
        ? t("mobile.todayNextIn").replace(
            "{duration}",
            formatDuration(minutesToNext, locale),
          )
        : phase === "unclosed"
          ? t("mobile.todayUnclosed")
          : null;
  // Completed visits get a quiet check; no-shows and open visits keep the
  // status badge (hidden for master-made confirmed bookings, see #264).
  const trailing =
    phase === "unclosed" ? (
      <View style={styles.closeChip}>
        <Text style={styles.closeChipText}>{t("mobile.todayCloseVisit")}</Text>
      </View>
    ) : status === "completed" && phase !== null ? (
      <View style={styles.doneMark}>
        <MaterialCommunityIcons
          color={colors.secondaryText}
          name="check"
          size={14}
        />
        <Text style={styles.doneText}>{t("mobile.todayVisitDone")}</Text>
      </View>
    ) : shouldShowAppointmentStatus(appointment) ? (
      <AppointmentStatusBadge label={statusLabel} status={status} />
    ) : null;

  const content = (
    <View
      style={[
        styles.appointmentRow,
        phase === "current" && styles.appointmentRowCurrent,
        isBehind && styles.appointmentRowBehind,
      ]}
    >
      <View style={styles.timeColumn}>
        <Text style={styles.startTime}>{startTime}</Text>
        <Text style={styles.endTime}>{endTime}</Text>
      </View>
      <View style={styles.appointmentDetails}>
        {label ? (
          <Text
            style={[
              styles.nextLabel,
              phase === "unclosed" && styles.unclosedLabel,
            ]}
          >
            {label}
          </Text>
        ) : null}
        <Text style={styles.serviceName}>{appointment.customer_name}</Text>
        <Text style={styles.helper}>
          {isCustomerlessAppointment(appointment)
            ? t("mobile.bookingWithoutCustomer")
            : appointment.service_name}{" "}
          · {formatDuration(appointment.duration_minutes, locale)}
        </Text>
        {progress !== null ? (
          <View style={styles.progressTrack}>
            <View
              style={[styles.progressFill, { width: `${progress * 100}%` }]}
            />
          </View>
        ) : null}
      </View>
      {trailing}
    </View>
  );

  const accessibilityLabel = [
    `${startTime}–${endTime}`,
    appointment.customer_name,
    label,
    phase === "unclosed"
      ? t("mobile.todayCloseVisit")
      : shouldShowAppointmentStatus(appointment)
        ? statusLabel
        : null,
  ]
    .filter(Boolean)
    .join(", ");

  return onPress ? (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  ) : (
    content
  );
}

/**
 * Current time for the Today labels: ticks every 30 seconds while the
 * screen shows today and jumps forward when the app returns to the
 * foreground, so a finished visit loses its label without a reload.
 */
function useClock(active: boolean): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!active) return;
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 30_000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") setNow(new Date());
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [active]);
  return now;
}

export const TodayTab = memo(TodayTabView);
