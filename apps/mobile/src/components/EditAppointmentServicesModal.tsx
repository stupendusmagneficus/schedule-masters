import type { Database } from "@schedule-app/api";
import type { MessageKey, SupportedLocale } from "@schedule-app/i18n";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  type BookingLine,
  buildDurationMinutes,
  buildListPriceAmounts,
  buildPriceAmounts,
  resolveBookingLines,
} from "../features/appointments/bookingLines";
import {
  loadAppointmentServiceLines,
  toBookingLines,
  updateAppointmentServices,
} from "../features/appointments/editAppointmentServices";
import { saveLineListPrices } from "../features/appointments/linePrice";
import type { MasterAppointment } from "../features/appointments/manualBooking";
import { RescheduleConflictError } from "../features/appointments/rescheduleAppointment";
import { getVisitDuration } from "../features/appointments/visitDurations";
import { colors } from "../theme/tokens";
import { typography } from "../theme/typography";
import type { Service } from "../types";
import { ActionButton } from "./ActionButton";
import { FullscreenModal } from "./FullscreenModal";
import { ManualBookingServicesField } from "./ManualBookingServicesField";

type EditAppointmentServicesModalProps = {
  readonly appointment: MasterAppointment;
  readonly client: SupabaseClient<Database>;
  readonly locale: SupportedLocale;
  readonly onClose: () => void;
  readonly onSaved: () => Promise<void>;
  readonly services: readonly Service[];
  readonly t: (key: MessageKey) => string;
  readonly visible: boolean;
  readonly workspaceId: string;
};

/**
 * Changes the services of an existing visit (owner feedback 18.12: a booking
 * made with the wrong service). Start, client and discount stay; a longer
 * visit that runs into another booking needs the master's confirmation.
 */
export function EditAppointmentServicesModal({
  appointment,
  client,
  locale,
  onClose,
  onSaved,
  services,
  t,
  visible,
  workspaceId,
}: EditAppointmentServicesModalProps) {
  const [lines, setLines] = useState<BookingLine[]>([]);
  const [isPriceInvalid, setPriceInvalid] = useState(false);
  const [isLoading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isSaving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const hasDiscount =
    Boolean(appointment.discount_percent) ||
    Number(appointment.list_price_amount ?? appointment.price_amount) >
      Number(appointment.price_amount);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadFailed(false);
    loadAppointmentServiceLines(client, workspaceId, appointment.id)
      .then((saved) => {
        if (active) setLines(toBookingLines(saved, services));
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [appointment.id, client, services, workspaceId]);

  const takesNoTime =
    lines.length > 0 &&
    getVisitDuration(
      resolveBookingLines(lines, services).map((line) => line.durationMinutes),
    ) === 0;

  async function save(allowOverlap: boolean) {
    const selected = resolveBookingLines(lines, services);
    if (!selected.length) return;
    setSaving(true);
    setSaveFailed(false);
    try {
      await updateAppointmentServices(
        client,
        workspaceId,
        appointment.id,
        selected.map(({ service }) => service.id),
        buildPriceAmounts(selected),
        { allowOverlap, durations: buildDurationMinutes(selected) },
      );
      const listPrices = buildListPriceAmounts(selected);
      if (listPrices) {
        await saveLineListPrices(
          client,
          workspaceId,
          [appointment.id],
          listPrices,
        );
      }
      setNeedsConfirmation(false);
      await onSaved();
    } catch (error) {
      if (!allowOverlap && error instanceof RescheduleConflictError) {
        setNeedsConfirmation(true);
      } else {
        setSaveFailed(true);
      }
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
        <View style={styles.footer}>
          {saveFailed ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {t("mobile.editBookingFailed")}
            </Text>
          ) : null}
          <ActionButton
            disabled={
              isLoading ||
              loadFailed ||
              isSaving ||
              needsConfirmation ||
              isPriceInvalid ||
              lines.length === 0 ||
              takesNoTime
            }
            label={t("mobile.editBookingSave")}
            loading={isSaving && !needsConfirmation}
            onPress={() => void save(false)}
            variant="primary"
          />
        </View>
      }
      onClose={onClose}
      title={t("mobile.editBooking")}
      visible={visible}
    >
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.content}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.description}>
          {t("mobile.editBookingDescription")}
        </Text>
        {isLoading ? (
          <ActivityIndicator color={colors.action} />
        ) : loadFailed ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {t("mobile.editBookingLoadFailed")}
          </Text>
        ) : (
          <ManualBookingServicesField
            locale={locale}
            onChange={(next) => {
              setNeedsConfirmation(false);
              setLines(next);
            }}
            lines={lines}
            onChangePrices={setLines}
            onPriceInvalidChange={setPriceInvalid}
            services={services}
            t={t}
          />
        )}
        {takesNoTime ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {t("mobile.visitDurationRequired")}
          </Text>
        ) : null}
        {hasDiscount ? (
          <Text style={styles.hint}>{t("mobile.editBookingDiscountKept")}</Text>
        ) : null}
        {needsConfirmation ? (
          <View accessibilityRole="alert" style={styles.notice}>
            <Text style={styles.noticeText}>
              {t("mobile.editBookingConflictConfirm")}
            </Text>
            <View style={styles.noticeActions}>
              <ActionButton
                disabled={isSaving}
                label={t("common.cancel")}
                onPress={() => setNeedsConfirmation(false)}
                style={styles.noticeAction}
                variant="neutral"
              />
              <ActionButton
                disabled={isSaving}
                label={t("mobile.editBookingConflictYes")}
                loading={isSaving}
                onPress={() => void save(true)}
                style={styles.noticeAction}
                variant="primary"
              />
            </View>
          </View>
        ) : null}
      </ScrollView>
    </FullscreenModal>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, padding: 20, paddingBottom: 32 },
  description: { ...typography.body, color: colors.secondaryText },
  error: { ...typography.caption, color: colors.danger },
  footer: { gap: 8 },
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
});
