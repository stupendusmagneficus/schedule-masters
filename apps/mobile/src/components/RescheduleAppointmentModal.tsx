import type { Database } from "@schedule-app/api";
import {
  formatDate,
  type MessageKey,
  type SupportedLocale,
} from "@schedule-app/i18n";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { hasAppointmentStarted } from "../features/appointments/appointmentActions";
import {
  type AppointmentServiceLine,
  loadAppointmentServiceLines,
} from "../features/appointments/editAppointmentServices";
import type { MasterAppointment } from "../features/appointments/manualBooking";
import {
  listRescheduleSlots,
  moveCancelsPayment,
  RescheduleConflictError,
  rescheduleMasterAppointment,
} from "../features/appointments/rescheduleAppointment";
import type { MasterSlotOption } from "../features/appointments/slotOptions";
import { getVisitDuration } from "../features/appointments/visitDurations";
import { formatDateInTimeZone } from "../features/availability/personalBlocks";
import {
  getDayTimelineSlotStart,
  timeToMinutes,
} from "../features/calendar/dayTimeline";
import { colors } from "../theme/tokens";
import { typography } from "../theme/typography";
import { ActionButton } from "./ActionButton";
import { DateTimePickerField } from "./DateTimePickerField";
import { FullscreenModal } from "./FullscreenModal";
import { SlotGrid } from "./SlotGrid";
import { VisitDurationFields } from "./VisitDurationFields";

type RescheduleAppointmentModalProps = {
  readonly appointment: MasterAppointment;
  readonly client: SupabaseClient<Database>;
  /** A time the master dropped the booking on in the week view. */
  readonly initialStartsAt?: string;
  readonly locale: SupportedLocale;
  readonly onClose: () => void;
  readonly onRescheduled: () => Promise<void>;
  readonly t: (key: MessageKey) => string;
  readonly timezone: string;
  readonly visible: boolean;
  readonly workspaceId: string;
};

export function RescheduleAppointmentModal({
  appointment,
  client,
  initialStartsAt,
  locale,
  onClose,
  onRescheduled,
  t,
  timezone,
  visible,
  workspaceId,
}: RescheduleAppointmentModalProps) {
  const [date, setDate] = useState(() =>
    formatDateInTimeZone(
      new Date(initialStartsAt ?? appointment.starts_at),
      timezone,
    ),
  );
  // The dropped time is offered once, on the first slot load of its date.
  const pendingDrop = useRef(initialStartsAt ?? null);
  // A taken (or out-of-hours) time the master picked: it needs a "move
  // anyway" confirmation, after which the bookings may overlap.
  const [conflictStartsAt, setConflictStartsAt] = useState<string | null>(null);
  // A paid visit picked for a future time: the payment is cancelled with the
  // move, so the master confirms that too.
  const [paymentConfirmation, setPaymentConfirmation] = useState<{
    readonly allowOverlap: boolean;
    readonly startsAt: string;
  } | null>(null);
  const [customTime, setCustomTime] = useState("");
  const [slots, setSlots] = useState<MasterSlotOption[]>([]);
  const [startsAt, setStartsAt] = useState("");
  const [isLoadingSlots, setLoadingSlots] = useState(false);
  const [isSaving, setSaving] = useState(false);
  const [hasError, setError] = useState(false);
  const [reloadVersion, setReloadVersion] = useState(0);

  const [lines, setLines] = useState<AppointmentServiceLine[]>([]);
  // New minutes per service; null while the booked ones stay.
  const [durations, setDurations] = useState<number[] | null>(null);
  const newDuration = durations ? getVisitDuration(durations) : undefined;
  // A chosen time survives a new duration if it is still free.
  const chosenStartsAt = useRef("");
  chosenStartsAt.current = startsAt || chosenStartsAt.current;

  useEffect(() => {
    let active = true;
    loadAppointmentServiceLines(client, workspaceId, appointment.id)
      .then((next) => {
        if (active) setLines(next);
      })
      .catch(() => {
        // Without the lines the booking still moves with its booked length.
      });
    return () => {
      active = false;
    };
  }, [appointment.id, client, workspaceId]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reloadVersion re-runs the query after a failed save.
  useEffect(() => {
    if (!visible || !date) return;
    let active = true;
    setLoadingSlots(true);
    setStartsAt("");
    void listRescheduleSlots(
      client,
      workspaceId,
      appointment.id,
      date,
      newDuration,
    )
      .then((nextSlots) => {
        if (!active) return;
        setSlots(nextSlots);
        const chosen = chosenStartsAt.current;
        if (nextSlots.some((slot) => slot.starts_at === chosen)) {
          setStartsAt(chosen);
        }
        const dropped = pendingDrop.current;
        if (dropped) {
          pendingDrop.current = null;
          const droppedTime = new Date(dropped).getTime();
          const match = nextSlots.find(
            (slot) => new Date(slot.starts_at).getTime() === droppedTime,
          );
          if (match) setStartsAt(match.starts_at);
          else setConflictStartsAt(dropped);
        }
      })
      .catch(() => {
        if (!active) return;
        setSlots([]);
        setError(true);
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });
    return () => {
      active = false;
    };
  }, [
    appointment.id,
    client,
    date,
    newDuration,
    reloadVersion,
    visible,
    workspaceId,
  ]);

  const isFinished =
    appointment.status === "completed" ||
    appointment.status === "no_show" ||
    hasAppointmentStarted(appointment.starts_at, new Date());

  function clearConfirmations() {
    setConflictStartsAt(null);
    setPaymentConfirmation(null);
  }

  async function save(
    target: string,
    allowOverlap: boolean,
    cancelPayment = false,
  ) {
    if (!target) return;
    if (!cancelPayment && moveCancelsPayment(appointment, target)) {
      setConflictStartsAt(null);
      setPaymentConfirmation({ allowOverlap, startsAt: target });
      return;
    }
    setSaving(true);
    setError(false);
    try {
      await rescheduleMasterAppointment(
        client,
        workspaceId,
        appointment.id,
        target,
        {
          allowOverlap,
          cancelPayment,
          durations: durations ?? undefined,
        },
      );
      clearConfirmations();
      await onRescheduled();
    } catch (saveError) {
      if (!allowOverlap && saveError instanceof RescheduleConflictError) {
        // Taken meanwhile: offer the same confirmation as for a busy time.
        setPaymentConfirmation(null);
        setConflictStartsAt(target);
      } else {
        setError(true);
      }
      setReloadVersion((version) => version + 1);
    } finally {
      setSaving(false);
    }
  }

  function pickCustomTime(value: string) {
    setCustomTime(value);
    setError(false);
    if (!/^\d{2}:\d{2}$/.test(value)) return;
    const target = getDayTimelineSlotStart(
      date,
      timeToMinutes(value),
      timezone,
    );
    const targetTime = new Date(target).getTime();
    const match = slots.find(
      (slot) => new Date(slot.starts_at).getTime() === targetTime,
    );
    setPaymentConfirmation(null);
    if (match) {
      setConflictStartsAt(null);
      setStartsAt(match.starts_at);
    } else {
      chosenStartsAt.current = "";
      setStartsAt("");
      setConflictStartsAt(target);
    }
  }

  const formatSlotTime = (value: string) =>
    formatDate(new Date(value), locale, {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: timezone,
    });

  return (
    <FullscreenModal
      closeDisabled={isSaving}
      closeIcon="chevron-left"
      closeLabel={t("common.back")}
      footer={
        <View style={styles.actions}>
          {hasError ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {t("mobile.rescheduleBookingFailed")}
            </Text>
          ) : null}
          <ActionButton
            disabled={
              !startsAt ||
              isSaving ||
              Boolean(conflictStartsAt) ||
              Boolean(paymentConfirmation)
            }
            label={t("mobile.rescheduleBookingSave")}
            loading={isSaving && !conflictStartsAt && !paymentConfirmation}
            onPress={() => void save(startsAt, false)}
            variant="primary"
          />
        </View>
      }
      onClose={onClose}
      title={t("mobile.rescheduleBooking")}
      visible={visible}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="interactive"
        contentContainerStyle={styles.form}
      >
        <Text style={styles.description}>
          {t(
            isFinished
              ? "mobile.rescheduleFinishedDescription"
              : "mobile.rescheduleBookingDescription",
          )}
        </Text>
        {paymentConfirmation ? (
          <View accessibilityRole="alert" style={styles.notice}>
            <Text style={styles.noticeText}>
              {t("mobile.movePaidPrompt").replace(
                "{time}",
                formatDate(new Date(paymentConfirmation.startsAt), locale, {
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                  month: "short",
                  timeZone: timezone,
                }),
              )}
            </Text>
            <View style={styles.noticeActions}>
              <ActionButton
                disabled={isSaving}
                label={t("common.cancel")}
                onPress={() => {
                  setPaymentConfirmation(null);
                  setCustomTime("");
                }}
                style={styles.noticeAction}
                variant="neutral"
              />
              <ActionButton
                disabled={isSaving}
                label={t("mobile.rescheduleConflictYes")}
                loading={isSaving}
                onPress={() =>
                  void save(
                    paymentConfirmation.startsAt,
                    paymentConfirmation.allowOverlap,
                    true,
                  )
                }
                style={styles.noticeAction}
                variant="primary"
              />
            </View>
          </View>
        ) : null}
        {conflictStartsAt ? (
          <View accessibilityRole="alert" style={styles.notice}>
            <Text style={styles.noticeText}>
              {t("mobile.rescheduleConflictConfirm").replace(
                "{time}",
                formatSlotTime(conflictStartsAt),
              )}
            </Text>
            <View style={styles.noticeActions}>
              <ActionButton
                disabled={isSaving}
                label={t("common.cancel")}
                onPress={() => {
                  setConflictStartsAt(null);
                  setCustomTime("");
                }}
                style={styles.noticeAction}
                variant="neutral"
              />
              <ActionButton
                disabled={isSaving}
                label={t("mobile.rescheduleConflictYes")}
                loading={isSaving}
                onPress={() => void save(conflictStartsAt, true)}
                style={styles.noticeAction}
                variant="primary"
              />
            </View>
          </View>
        ) : null}
        {lines.length ? (
          <VisitDurationFields
            disabled={isSaving}
            durations={durations ?? lines.map((line) => line.durationMinutes)}
            locale={locale}
            onChange={(next) => {
              setError(false);
              clearConfirmations();
              setCustomTime("");
              setDurations(next);
            }}
            serviceNames={lines.map((line) => line.serviceName)}
            t={t}
          />
        ) : null}
        <DateTimePickerField
          label={t("mobile.manualBookingDate")}
          locale={locale}
          mode="date"
          onChange={(nextDate) => {
            setError(false);
            clearConfirmations();
            setCustomTime("");
            setDate(nextDate);
          }}
          placeholder={t("mobile.personalBlockDatePlaceholder")}
          t={t}
          value={date}
        />
        <View>
          <Text style={styles.sectionTitle}>
            {t("mobile.manualBookingTime")}
          </Text>
          <SlotGrid
            isLoading={isLoadingSlots}
            locale={locale}
            onSelect={(next) => {
              clearConfirmations();
              setCustomTime("");
              setStartsAt(next);
            }}
            selectedStartsAt={startsAt}
            slots={slots}
            t={t}
            timezone={timezone}
          />
        </View>
        {isLoadingSlots ? null : (
          <View style={styles.customTime}>
            <DateTimePickerField
              label={t("mobile.rescheduleCustomTime")}
              locale={locale}
              mode="time"
              onChange={pickCustomTime}
              placeholder="--:--"
              t={t}
              value={customTime}
            />
            <Text style={styles.hint}>
              {t("mobile.rescheduleCustomTimeHint")}
            </Text>
          </View>
        )}
      </ScrollView>
    </FullscreenModal>
  );
}

const styles = StyleSheet.create({
  actions: { gap: 8 },
  description: { ...typography.body, color: colors.secondaryText },
  error: { ...typography.caption, color: colors.danger },
  customTime: { gap: 6 },
  hint: { ...typography.caption, color: colors.secondaryText },
  notice: {
    backgroundColor: colors.pendingSoft,
    borderRadius: 12,
    gap: 12,
    padding: 12,
  },
  noticeAction: { flex: 1 },
  noticeActions: { flexDirection: "row", gap: 10 },
  noticeText: { ...typography.body, color: colors.primaryText },
  form: { gap: 18, padding: 20, paddingBottom: 32 },
  sectionTitle: {
    ...typography.label,
    color: colors.primaryText,
    fontWeight: "700",
  },
});
