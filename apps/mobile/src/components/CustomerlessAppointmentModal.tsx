import type { Database } from "@schedule-app/api";
import type { MessageKey, SupportedLocale } from "@schedule-app/i18n";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import {
  deleteCustomerlessAppointment,
  getCustomerlessDraft,
  updateCustomerlessAppointment,
} from "../features/appointments/customerlessAppointment";
import type { MasterAppointment } from "../features/appointments/manualBooking";
import { useCustomerlessForm } from "../features/appointments/useCustomerlessForm";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import { ActionButton } from "./ActionButton";
import {
  CustomerlessAppointmentActions,
  CustomerlessAppointmentFields,
} from "./CustomerlessAppointmentForm";
import { FullscreenModal } from "./FullscreenModal";

type CustomerlessAppointmentModalProps = {
  readonly appointment: MasterAppointment;
  readonly client: SupabaseClient<Database>;
  readonly locale: SupportedLocale;
  readonly onClose: () => void;
  readonly onDeleted: () => Promise<void>;
  readonly onSaved: () => Promise<void>;
  readonly t: (key: MessageKey) => string;
  readonly timezone: string;
  readonly workspaceId: string;
};

/** Opens a saved booking without a client: change, move or delete it. */
export function CustomerlessAppointmentModal({
  appointment,
  client,
  locale,
  onClose,
  onDeleted,
  onSaved,
  t,
  timezone,
  workspaceId,
}: CustomerlessAppointmentModalProps) {
  const [isConfirmingDelete, setConfirmingDelete] = useState(false);
  const form = useCustomerlessForm({
    initialDraft: getCustomerlessDraft(appointment, timezone),
    onSave: async (draft, options) => {
      await updateCustomerlessAppointment(
        client,
        workspaceId,
        timezone,
        appointment.id,
        draft,
        options,
      );
      await onSaved();
    },
  });

  return (
    <FullscreenModal
      closeDisabled={form.isSaving}
      closeLabel={t("common.cancel")}
      footer={
        isConfirmingDelete ? (
          <View accessibilityRole="alert" style={styles.confirmation}>
            <Text style={styles.confirmationText}>
              {t(
                form.hasFailed
                  ? "common.error"
                  : "mobile.customerlessDeleteConfirm",
              )}
            </Text>
            <View style={styles.confirmationActions}>
              <ActionButton
                disabled={form.isSaving}
                label={t("common.cancel")}
                onPress={() => setConfirmingDelete(false)}
                style={styles.confirmationAction}
                variant="neutral"
              />
              <ActionButton
                disabled={form.isSaving}
                label={t("mobile.personalBlockDelete")}
                loading={form.isSaving}
                onPress={() =>
                  void form.run(async () => {
                    await deleteCustomerlessAppointment(
                      client,
                      workspaceId,
                      appointment.id,
                    );
                    await onDeleted();
                  })
                }
                style={styles.confirmationAction}
                variant="destructiveConfirm"
              />
            </View>
          </View>
        ) : (
          <CustomerlessAppointmentActions
            form={form}
            saveLabel={t("mobile.personalBlockSaveChanges")}
            t={t}
          >
            <ActionButton
              disabled={form.isSaving}
              label={t("mobile.personalBlockDelete")}
              onPress={() => setConfirmingDelete(true)}
              variant="destructive"
            />
          </CustomerlessAppointmentActions>
        )
      }
      onClose={onClose}
      title={t("mobile.customerlessEditTitle")}
      visible
    >
      <CustomerlessAppointmentFields form={form} locale={locale} t={t} />
    </FullscreenModal>
  );
}

const styles = StyleSheet.create({
  confirmation: {
    backgroundColor: colors.dangerSoft,
    borderRadius: radii.surface,
    gap: 12,
    padding: 12,
  },
  confirmationAction: { flex: 1 },
  confirmationActions: { flexDirection: "row", gap: 10 },
  confirmationText: { ...typography.body, color: colors.primaryText },
});
