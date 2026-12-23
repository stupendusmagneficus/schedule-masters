import type { MessageKey, SupportedLocale } from "@schedule-app/i18n";
import type { ReactNode } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import {
  CUSTOMERLESS_TITLE_MAX_LENGTH,
  type CustomerlessValidationError,
} from "../features/appointments/customerlessAppointment";
import type { CustomerlessForm } from "../features/appointments/useCustomerlessForm";
import { useWorkspaceLocations } from "../features/locations/WorkspaceLocationsContext";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import { ActionButton } from "./ActionButton";
import { DateTimePickerField } from "./DateTimePickerField";
import { DurationPickerField } from "./DurationPickerField";
import { LocationPickerField } from "./LocationPickerField";

type Translate = (key: MessageKey) => string;

const errorKeys: Record<CustomerlessValidationError, MessageKey> = {
  date: "mobile.personalBlockDateInvalid",
  duration: "mobile.customerlessDurationInvalid",
  endsNextDay: "mobile.customerlessEndsNextDay",
  time: "mobile.personalBlockTimeInvalid",
  title: "mobile.customerlessTitleRequired",
};

/** Fields of a booking without a client: a title, the time, place and note. */
export function CustomerlessAppointmentFields({
  form,
  header,
  locale,
  t,
}: {
  readonly form: CustomerlessForm;
  readonly header?: ReactNode;
  readonly locale: SupportedLocale;
  readonly t: Translate;
}) {
  const { locations } = useWorkspaceLocations();
  const { draft, update, validationError } = form;

  return (
    <ScrollView
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={styles.form}
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
    >
      {header}
      <Text style={styles.description}>
        {t("mobile.customerlessDescription")}
      </Text>
      <View style={styles.field}>
        <Text style={styles.label}>{t("mobile.customerlessTitle")}</Text>
        <TextInput
          accessibilityLabel={t("mobile.customerlessTitle")}
          autoCapitalize="sentences"
          maxLength={CUSTOMERLESS_TITLE_MAX_LENGTH}
          onChangeText={(title) => update({ title })}
          placeholder={t("mobile.customerlessTitlePlaceholder")}
          placeholderTextColor={colors.secondaryText}
          style={[
            styles.input,
            validationError === "title" && styles.inputError,
          ]}
          value={draft.title}
        />
      </View>
      <DateTimePickerField
        label={t("mobile.manualBookingDate")}
        locale={locale}
        mode="date"
        onChange={(date) => update({ date })}
        placeholder={t("mobile.personalBlockDatePlaceholder")}
        t={t}
        value={draft.date}
      />
      <View style={styles.timeRow}>
        <View style={styles.timeField}>
          <DateTimePickerField
            label={t("mobile.personalBlockStart")}
            locale={locale}
            mode="time"
            onChange={(startTime) => update({ startTime })}
            placeholder={t("mobile.personalBlockTimePlaceholder")}
            t={t}
            value={draft.startTime}
          />
        </View>
        <View style={styles.timeField}>
          <DurationPickerField
            error={
              validationError === "duration" ||
              validationError === "endsNextDay"
            }
            label={t("mobile.serviceDuration")}
            locale={locale}
            onChange={(duration) => update({ duration })}
            t={t}
            value={draft.duration}
          />
        </View>
      </View>
      <LocationPickerField
        locations={locations}
        onChange={(locationId) => update({ locationId })}
        t={t}
        value={draft.locationId}
      />
      <View style={styles.field}>
        <Text style={styles.label}>{t("mobile.manualBookingNote")}</Text>
        <TextInput
          accessibilityLabel={t("mobile.manualBookingNote")}
          maxLength={1000}
          multiline
          onChangeText={(note) => update({ note })}
          style={[styles.input, styles.multilineInput]}
          value={draft.note}
        />
      </View>
    </ScrollView>
  );
}

/** Save button with the validation error or the "time is taken" question. */
export function CustomerlessAppointmentActions({
  children,
  form,
  saveLabel,
  t,
}: {
  readonly children?: ReactNode;
  readonly form: CustomerlessForm;
  readonly saveLabel: string;
  readonly t: Translate;
}) {
  if (form.hasConflict) {
    return (
      <View accessibilityRole="alert" style={styles.notice}>
        <Text style={styles.noticeText}>
          {t("mobile.customerlessConflict")}
        </Text>
        <View style={styles.noticeActions}>
          <ActionButton
            disabled={form.isSaving}
            label={t("common.cancel")}
            onPress={form.dismissConflict}
            style={styles.noticeAction}
            variant="neutral"
          />
          <ActionButton
            disabled={form.isSaving}
            label={t("mobile.customerlessConflictYes")}
            loading={form.isSaving}
            onPress={() => void form.submit(true)}
            style={styles.noticeAction}
            variant="primary"
          />
        </View>
      </View>
    );
  }

  const errorMessage = form.validationError
    ? t(errorKeys[form.validationError])
    : form.hasFailed
      ? t("common.error")
      : null;
  return (
    <View style={styles.actions}>
      {errorMessage ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {errorMessage}
        </Text>
      ) : null}
      <ActionButton
        disabled={form.isSaving}
        label={saveLabel}
        loading={form.isSaving}
        loadingLabel={t("common.loading")}
        onPress={() => void form.submit()}
        variant="primary"
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { gap: 8 },
  description: { ...typography.body, color: colors.secondaryText },
  error: { ...typography.caption, color: colors.danger },
  field: { gap: 8 },
  form: { gap: 18, padding: 20, paddingBottom: 32 },
  input: {
    ...typography.input,
    borderColor: colors.border,
    borderRadius: radii.control,
    borderWidth: StyleSheet.hairlineWidth,
    color: colors.primaryText,
    height: 48,
    paddingHorizontal: 16,
    paddingVertical: 0,
  },
  inputError: { borderColor: colors.danger, borderWidth: 1 },
  label: {
    ...typography.caption,
    color: colors.primaryText,
    fontWeight: "600",
  },
  multilineInput: {
    borderRadius: radii.surface,
    height: undefined,
    lineHeight: typography.body.lineHeight,
    minHeight: 96,
    paddingTop: 14,
    textAlignVertical: "top",
  },
  notice: {
    backgroundColor: colors.pendingSoft,
    borderRadius: radii.surface,
    gap: 12,
    padding: 12,
  },
  noticeAction: { flex: 1 },
  noticeActions: { flexDirection: "row", gap: 10 },
  noticeText: { ...typography.body, color: colors.primaryText },
  timeField: { flex: 1 },
  timeRow: { flexDirection: "row", gap: 8 },
});
