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

import { buildPriceAmounts } from "../features/appointments/bookingPrice";
import {
  loadAppointmentServiceLines,
  toAppointmentServicesDraft,
  updateAppointmentServices,
} from "../features/appointments/editAppointmentServices";
import {
  buildListPriceAmounts,
  type LinePriceOverrides,
  saveLineListPrices,
} from "../features/appointments/linePrice";
import type { MasterAppointment } from "../features/appointments/manualBooking";
import { RescheduleConflictError } from "../features/appointments/rescheduleAppointment";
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
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [linePrices, setLinePrices] = useState<LinePriceOverrides>({
    listPrices: {},
    priceOverrides: {},
  });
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
      .then((lines) => {
        if (!active) return;
        const draft = toAppointmentServicesDraft(lines, services);
        setServiceIds([...draft.serviceIds]);
        setLinePrices({
          listPrices: draft.listPrices,
          priceOverrides: draft.priceOverrides,
        });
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

  async function save(allowOverlap: boolean) {
    const selected = serviceIds
      .map((id) => services.find((service) => service.id === id))
      .filter((service): service is Service => Boolean(service));
    if (!selected.length) return;
    setSaving(true);
    setSaveFailed(false);
    try {
      await updateAppointmentServices(
        client,
        workspaceId,
        appointment.id,
        serviceIds,
        buildPriceAmounts(selected, linePrices.priceOverrides),
        { allowOverlap },
      );
      const listPrices = buildListPriceAmounts(selected, linePrices);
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
              serviceIds.length === 0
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
              setServiceIds(next);
            }}
            linePrices={linePrices}
            onChangeLinePrices={setLinePrices}
            onPriceInvalidChange={setPriceInvalid}
            serviceIds={serviceIds}
            services={services}
            t={t}
          />
        )}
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
