import type { Database } from "@schedule-app/api";
import {
  formatDate,
  type MessageKey,
  type SupportedLocale,
} from "@schedule-app/i18n";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import type { MasterAppointment } from "../features/appointments/manualBooking";
import {
  listRescheduleSlots,
  rescheduleMasterAppointment,
} from "../features/appointments/rescheduleAppointment";
import type { MasterSlotOption } from "../features/appointments/slotOptions";
import { formatDateInTimeZone } from "../features/availability/personalBlocks";
import { colors } from "../theme/tokens";
import { typography } from "../theme/typography";
import { ActionButton } from "./ActionButton";
import { DateTimePickerField } from "./DateTimePickerField";
import { FullscreenModal } from "./FullscreenModal";
import { SlotGrid } from "./SlotGrid";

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
  const [dropUnavailable, setDropUnavailable] = useState<string | null>(null);
  const [slots, setSlots] = useState<MasterSlotOption[]>([]);
  const [startsAt, setStartsAt] = useState("");
  const [isLoadingSlots, setLoadingSlots] = useState(false);
  const [isSaving, setSaving] = useState(false);
  const [hasError, setError] = useState(false);
  const [reloadVersion, setReloadVersion] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reloadVersion re-runs the query after a failed save.
  useEffect(() => {
    if (!visible || !date) return;
    let active = true;
    setLoadingSlots(true);
    setStartsAt("");
    void listRescheduleSlots(client, workspaceId, appointment.id, date)
      .then((nextSlots) => {
        if (!active) return;
        setSlots(nextSlots);
        const dropped = pendingDrop.current;
        if (dropped) {
          pendingDrop.current = null;
          const droppedTime = new Date(dropped).getTime();
          const match = nextSlots.find(
            (slot) => new Date(slot.starts_at).getTime() === droppedTime,
          );
          if (match) setStartsAt(match.starts_at);
          else setDropUnavailable(dropped);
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
  }, [appointment.id, client, date, reloadVersion, visible, workspaceId]);

  async function save() {
    if (!startsAt) return;
    setSaving(true);
    setError(false);
    try {
      await rescheduleMasterAppointment(
        client,
        workspaceId,
        appointment.id,
        startsAt,
      );
      await onRescheduled();
    } catch {
      setError(true);
      setReloadVersion((version) => version + 1);
    } finally {
      setSaving(false);
    }
  }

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
            disabled={!startsAt || isSaving}
            label={t("mobile.rescheduleBookingSave")}
            loading={isSaving}
            onPress={() => void save()}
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
          {t("mobile.rescheduleBookingDescription")}
        </Text>
        {dropUnavailable ? (
          <Text accessibilityRole="alert" style={styles.notice}>
            {t("mobile.rescheduleDropUnavailable").replace(
              "{time}",
              formatDate(new Date(dropUnavailable), locale, {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: timezone,
              }),
            )}
          </Text>
        ) : null}
        <DateTimePickerField
          label={t("mobile.manualBookingDate")}
          locale={locale}
          mode="date"
          onChange={(nextDate) => {
            setError(false);
            setDropUnavailable(null);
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
              setDropUnavailable(null);
              setStartsAt(next);
            }}
            selectedStartsAt={startsAt}
            slots={slots}
            t={t}
            timezone={timezone}
          />
        </View>
      </ScrollView>
    </FullscreenModal>
  );
}

const styles = StyleSheet.create({
  actions: { gap: 8 },
  description: { ...typography.body, color: colors.secondaryText },
  error: { ...typography.caption, color: colors.danger },
  notice: {
    ...typography.body,
    backgroundColor: colors.pendingSoft,
    borderRadius: 12,
    color: colors.primaryText,
    overflow: "hidden",
    padding: 12,
  },
  form: { gap: 18, padding: 20, paddingBottom: 32 },
  sectionTitle: {
    ...typography.label,
    color: colors.primaryText,
    fontWeight: "700",
  },
});
