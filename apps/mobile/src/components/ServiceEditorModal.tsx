import type { ServiceLocale } from "@schedule-app/api";
import type { MessageKey, SupportedLocale } from "@schedule-app/i18n";
import { type ReactNode, useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  createServiceDraft,
  type ServiceDraft,
  ServiceTranslationQuotaExceededError,
  type ServiceTranslationResult,
  type ServiceValidationError,
  serviceCurrencies,
  validateServiceDraft,
} from "../features/services/serviceCatalog";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import type { Service } from "../types";
import { ActionButton } from "./ActionButton";
import { DurationPickerField } from "./DurationPickerField";
import { FullscreenModal } from "./FullscreenModal";
import { ServiceBookingStepField } from "./ServiceBookingStepField";

type ServiceEditorModalProps = {
  readonly categories: readonly string[];
  readonly error: string | null;
  readonly isSaving: boolean;
  readonly onClose: () => void;
  readonly onSave: (draft: ServiceDraft) => Promise<void>;
  readonly onTranslate: (
    draft: Pick<
      ServiceDraft,
      "category" | "description" | "name" | "sourceLocale"
    >,
  ) => Promise<ServiceTranslationResult>;
  readonly locale: SupportedLocale;
  readonly service: Service | null;
  readonly t: (key: MessageKey) => string;
  readonly visible: boolean;
  /** The workspace online booking step, shown on the "Default" option. */
  readonly workspaceBookingIntervalMinutes?: number;
};

export function ServiceEditorModal({
  categories,
  error,
  isSaving,
  onClose,
  onSave,
  onTranslate,
  locale,
  service,
  t,
  visible,
  workspaceBookingIntervalMinutes,
}: ServiceEditorModalProps) {
  const [draft, setDraft] = useState<ServiceDraft>(() =>
    createServiceDraft(service, locale),
  );
  const [validationError, setValidationError] =
    useState<ServiceValidationError | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [showTranslations, setShowTranslations] = useState(false);
  const [translationError, setTranslationError] = useState<string | null>(null);
  const [translationQuota, setTranslationQuota] = useState<
    ServiceTranslationResult["quota"] | null
  >(null);

  useEffect(() => {
    if (!visible) return;
    setDraft(createServiceDraft(service, locale));
    setValidationError(null);
    setTranslationError(null);
    setTranslationQuota(null);
    setShowTranslations(
      Boolean(service && Object.keys(service.translations ?? {}).length),
    );
  }, [locale, service, visible]);

  function updateDraft(patch: Partial<ServiceDraft>) {
    setDraft((current) => ({
      ...current,
      ...patch,
    }));
    setValidationError(null);
  }

  async function handleSave() {
    const nextValidationError = validateServiceDraft(draft);
    setValidationError(nextValidationError);
    if (nextValidationError) return;

    try {
      await onSave(draft);
    } catch {
      // The parent displays the server error through the error prop.
    }
  }

  async function handleTranslate() {
    if (!draft.name.trim()) {
      setTranslationError(t("mobile.serviceTranslationNameRequired"));
      return;
    }
    setIsTranslating(true);
    setTranslationError(null);
    try {
      const result = await onTranslate({
        ...draft,
        sourceLocale: draft.sourceLocale ?? locale,
      });
      setDraft((current) => ({
        ...current,
        translations: { ...result.translations, ...current.translations },
      }));
      setTranslationQuota(result.quota);
      setShowTranslations(true);
    } catch (error) {
      if (error instanceof ServiceTranslationQuotaExceededError) {
        setTranslationQuota(error.quota);
        setTranslationError(
          error.quota ? null : t("mobile.serviceTranslationQuotaExceeded"),
        );
        return;
      }
      setTranslationError(t("mobile.serviceTranslationFailed"));
    } finally {
      setIsTranslating(false);
    }
  }

  function updateTranslation(
    targetLocale: ServiceLocale,
    patch: Partial<{
      name: string;
      description: string | null;
      category: string | null;
    }>,
  ) {
    setDraft((current) => ({
      ...current,
      translations: {
        ...current.translations,
        [targetLocale]: {
          name: current.translations?.[targetLocale]?.name ?? "",
          description:
            current.translations?.[targetLocale]?.description ?? null,
          category: current.translations?.[targetLocale]?.category ?? null,
          ...patch,
        },
      },
    }));
  }

  const errorMessage = validationError
    ? validationMessage(validationError, t)
    : error;
  const quotaNotice =
    translationQuota?.remaining === 0
      ? t("mobile.serviceTranslationQuotaExceeded")
      : translationQuota &&
          translationQuota.remaining <= translationQuota.limit * 0.2
        ? t("mobile.serviceTranslationQuotaWarning")
            .replace("{remaining}", String(translationQuota.remaining))
            .replace("{limit}", String(translationQuota.limit))
        : null;

  return (
    <FullscreenModal
      closeIcon="chevron-left"
      closeLabel={t("common.back")}
      closeDisabled={isSaving || isTranslating}
      onClose={onClose}
      title={service ? t("mobile.serviceEdit") : t("mobile.serviceCreate")}
      visible={visible}
      footer={
        <View style={styles.actions}>
          {errorMessage ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {errorMessage}
            </Text>
          ) : null}
          <View style={styles.actionRow}>
            <ActionButton
              disabled={isSaving || isTranslating}
              label={t("common.cancel")}
              onPress={onClose}
              style={styles.actionButton}
              variant="neutral"
            />
            <ActionButton
              disabled={isSaving || isTranslating}
              label={t("mobile.serviceSave")}
              loading={isSaving}
              loadingLabel={t("common.loading")}
              onPress={() => void handleSave()}
              style={styles.actionButton}
              variant="primary"
            />
          </View>
        </View>
      }
    >
      <View style={styles.body}>
        <ScrollView
          automaticallyAdjustKeyboardInsets
          keyboardDismissMode="interactive"
          contentContainerStyle={styles.form}
          keyboardShouldPersistTaps="handled"
          pointerEvents={isTranslating ? "none" : "auto"}
        >
          <Section title={t("mobile.serviceSectionMain")}>
            <Field
              error={validationError === "name"}
              label={t("mobile.serviceName")}
              onChangeText={(name) => updateDraft({ name })}
              value={draft.name}
            />
            <View style={styles.field}>
              <Text style={styles.label}>{t("mobile.serviceCategory")}</Text>
              {categories.length > 0 ? (
                <View style={styles.chips}>
                  {categories.map((category) => {
                    const selected =
                      draft.category.trim().toLocaleLowerCase() ===
                      category.toLocaleLowerCase();
                    return (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        key={category}
                        onPress={() => updateDraft({ category })}
                        style={[styles.chip, selected && styles.chipSelected]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            selected && styles.chipTextSelected,
                          ]}
                        >
                          {category}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
              <TextInput
                accessibilityLabel={t("mobile.serviceCategory")}
                autoCapitalize="sentences"
                onChangeText={(category) => updateDraft({ category })}
                placeholder={t(
                  categories.length > 0
                    ? "mobile.serviceCategoryNewPlaceholder"
                    : "mobile.serviceCategoryPlaceholder",
                )}
                placeholderTextColor={colors.secondaryText}
                style={styles.input}
                value={draft.category}
              />
            </View>
            <Field
              error={validationError === "description"}
              label={t("mobile.serviceDescription")}
              multiline
              onChangeText={(description) => updateDraft({ description })}
              value={draft.description}
            />
          </Section>
          <Section title={t("mobile.serviceSectionTimePrice")}>
            <View style={styles.row}>
              <View style={styles.rowField}>
                <DurationPickerField
                  allowZero
                  error={validationError === "durationMinutes"}
                  label={t("mobile.serviceDuration")}
                  locale={locale}
                  onChange={(durationMinutes) =>
                    updateDraft(
                      // A step that matched the old duration follows it.
                      draft.bookingIntervalMinutes &&
                        draft.bookingIntervalMinutes ===
                          draft.durationMinutes &&
                        Number(durationMinutes) >= 5 &&
                        Number(durationMinutes) % 5 === 0 &&
                        Number(durationMinutes) <= 420
                        ? {
                            bookingIntervalMinutes: durationMinutes,
                            durationMinutes,
                          }
                        : { durationMinutes },
                    )
                  }
                  t={t}
                  value={draft.durationMinutes}
                />
              </View>
              <View style={styles.rowField}>
                <Field
                  error={validationError === "priceAmount"}
                  keyboardType="decimal-pad"
                  label={t("mobile.servicePrice")}
                  onChangeText={(priceAmount) => updateDraft({ priceAmount })}
                  value={draft.priceAmount}
                />
              </View>
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>{t("mobile.serviceCurrency")}</Text>
              <View accessibilityRole="radiogroup" style={styles.chips}>
                {serviceCurrencies.map((currency) => {
                  const selected =
                    draft.currency.trim().toUpperCase() === currency;
                  return (
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      key={currency}
                      onPress={() => updateDraft({ currency })}
                      style={[
                        styles.chip,
                        selected && styles.chipSelected,
                        validationError === "currency" && styles.inputError,
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextSelected,
                        ]}
                      >
                        {currency}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <View style={styles.row}>
              <View style={styles.rowField}>
                <Field
                  error={validationError === "bufferBeforeMinutes"}
                  keyboardType="number-pad"
                  label={t("mobile.serviceBufferBefore")}
                  onChangeText={(bufferBeforeMinutes) =>
                    updateDraft({ bufferBeforeMinutes })
                  }
                  value={draft.bufferBeforeMinutes}
                />
              </View>
              <View style={styles.rowField}>
                <Field
                  error={validationError === "bufferAfterMinutes"}
                  keyboardType="number-pad"
                  label={t("mobile.serviceBufferAfter")}
                  onChangeText={(bufferAfterMinutes) =>
                    updateDraft({ bufferAfterMinutes })
                  }
                  value={draft.bufferAfterMinutes}
                />
              </View>
            </View>
            <Text style={styles.hint}>{t("mobile.serviceBufferHint")}</Text>
            <ServiceBookingStepField
              error={validationError === "bookingIntervalMinutes"}
              locale={locale}
              onChange={(bookingIntervalMinutes) =>
                updateDraft({ bookingIntervalMinutes })
              }
              t={t}
              value={draft.bookingIntervalMinutes ?? ""}
              workspaceStepMinutes={workspaceBookingIntervalMinutes}
            />
          </Section>
          <Section title={t("mobile.serviceTranslationsTitle")}>
            <ActionButton
              disabled={isTranslating || isSaving}
              label={t("mobile.serviceTranslateWithAi")}
              loading={isTranslating}
              loadingLabel={t("mobile.serviceTranslationLoading")}
              onPress={() => void handleTranslate()}
              variant="secondary"
            />
            <Text style={styles.hint}>
              {t("mobile.serviceTranslationReviewHint")}
            </Text>
            {quotaNotice ? (
              <Text
                accessibilityRole="alert"
                style={[
                  styles.quotaNotice,
                  translationQuota?.remaining === 0 && styles.quotaExhausted,
                ]}
              >
                {quotaNotice}
              </Text>
            ) : null}
            {translationError ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {translationError}
              </Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showTranslations }}
              onPress={() => setShowTranslations((current) => !current)}
              style={styles.translationToggle}
            >
              <Text style={styles.toggleText}>
                {t(
                  showTranslations
                    ? "mobile.serviceTranslationsHide"
                    : "mobile.serviceTranslationsShow",
                )}
              </Text>
            </Pressable>
            {showTranslations ? (
              <View style={styles.field}>
                <Text style={styles.label}>
                  {t("mobile.serviceSourceLanguage")}
                </Text>
                <View style={styles.chips}>
                  {serviceLocales.map((option) => (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{
                        selected: draft.sourceLocale === option.locale,
                      }}
                      key={option.locale}
                      onPress={() =>
                        updateDraft({ sourceLocale: option.locale })
                      }
                      style={[
                        styles.chip,
                        draft.sourceLocale === option.locale &&
                          styles.chipSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          draft.sourceLocale === option.locale &&
                            styles.chipTextSelected,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
            {showTranslations &&
              serviceLocales
                .filter((option) => option.locale !== draft.sourceLocale)
                .map(({ label, locale: targetLocale }) => (
                  <View key={targetLocale} style={styles.translationFields}>
                    <Text style={styles.translationTitle}>{label}</Text>
                    <Field
                      label={`${t("mobile.serviceName").replace(" *", "")} · ${label}`}
                      onChangeText={(name) =>
                        updateTranslation(targetLocale, { name })
                      }
                      value={draft.translations?.[targetLocale]?.name ?? ""}
                    />
                    <Field
                      label={`${t("mobile.serviceDescription")} · ${label}`}
                      multiline
                      onChangeText={(description) =>
                        updateTranslation(targetLocale, { description })
                      }
                      value={
                        draft.translations?.[targetLocale]?.description ?? ""
                      }
                    />
                    {draft.category.trim() ? (
                      <Field
                        label={`${t("mobile.serviceCategory")} · ${label}`}
                        onChangeText={(category) =>
                          updateTranslation(targetLocale, { category })
                        }
                        value={
                          draft.translations?.[targetLocale]?.category ?? ""
                        }
                      />
                    ) : null}
                  </View>
                ))}
          </Section>
          <Section title={t("mobile.serviceSectionMore")}>
            <Field
              error={validationError === "sortOrder"}
              keyboardType="number-pad"
              label={t("mobile.serviceSortOrder")}
              onChangeText={(sortOrder) => updateDraft({ sortOrder })}
              value={draft.sortOrder}
            />
            <Text style={styles.hint}>{t("mobile.serviceSortOrderHint")}</Text>
          </Section>
        </ScrollView>
      </View>
    </FullscreenModal>
  );
}

function Field({
  autoCapitalize,
  error = false,
  keyboardType,
  label,
  multiline = false,
  onChangeText,
  value,
}: {
  readonly autoCapitalize?: "none" | "sentences";
  readonly error?: boolean;
  readonly keyboardType?: "decimal-pad" | "number-pad";
  readonly label: string;
  readonly multiline?: boolean;
  readonly onChangeText: (value: string) => void;
  readonly value: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        // Names and descriptions start with a capital; numbers need none.
        autoCapitalize={autoCapitalize ?? (keyboardType ? "none" : "sentences")}
        keyboardType={keyboardType}
        multiline={multiline}
        onChangeText={onChangeText}
        // A multiline field that scrolls on its own makes iOS scroll the
        // page back to its caret while the master scrolls the form; let it
        // grow with the text instead.
        scrollEnabled={!multiline}
        placeholderTextColor={colors.secondaryText}
        style={[
          styles.input,
          multiline && styles.multilineInput,
          error && styles.inputError,
        ]}
        value={value}
      />
    </View>
  );
}

function Section({
  children,
  title,
}: {
  readonly children: ReactNode;
  readonly title: string;
}) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Text>
      <View style={styles.sectionCard}>{children}</View>
    </View>
  );
}

function validationMessage(
  error: ServiceValidationError,
  t: ServiceEditorModalProps["t"],
): string {
  const keys: Record<ServiceValidationError, MessageKey> = {
    bookingIntervalMinutes: "mobile.serviceBookingStepInvalid",
    bufferAfterMinutes: "mobile.serviceBufferInvalid",
    bufferBeforeMinutes: "mobile.serviceBufferInvalid",
    currency: "mobile.serviceCurrencyInvalid",
    description: "mobile.serviceDescriptionInvalid",
    durationMinutes: "mobile.serviceDurationInvalid",
    name: "mobile.serviceNameInvalid",
    priceAmount: "mobile.servicePriceInvalid",
    sortOrder: "mobile.serviceSortOrderInvalid",
  };
  return t(keys[error]);
}

const serviceLocales: readonly { label: string; locale: ServiceLocale }[] = [
  { label: "English", locale: "en" },
  { label: "Čeština", locale: "cz" },
  { label: "Slovenčina", locale: "sk" },
  { label: "Русский", locale: "ru" },
  { label: "Українська", locale: "uk" },
];

const styles = StyleSheet.create({
  actionButton: { flex: 1 },
  actionRow: { flexDirection: "row", gap: 12 },
  actions: { gap: 12 },
  body: { flex: 1 },
  chip: {
    alignItems: "center",
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 14,
  },
  chipSelected: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  chipText: { ...typography.label, color: colors.primaryText },
  chipTextSelected: { color: colors.accent, fontWeight: "700" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  error: { ...typography.caption, color: colors.danger },
  field: { gap: 8 },
  form: { gap: 24, padding: 16, paddingBottom: 40 },
  hint: { ...typography.caption, color: colors.secondaryText },
  input: {
    ...typography.input,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.control,
    borderWidth: StyleSheet.hairlineWidth,
    color: colors.primaryText,
    height: 48,
    paddingHorizontal: 16,
    paddingVertical: 0,
    textAlignVertical: "center",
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
    paddingBottom: 14,
    paddingTop: 14,
    textAlignVertical: "top",
  },
  quotaExhausted: {
    backgroundColor: colors.dangerSoft,
    color: colors.danger,
  },
  quotaNotice: {
    ...typography.caption,
    backgroundColor: colors.pendingSoft,
    borderRadius: radii.surface,
    color: colors.pendingText,
    padding: 12,
  },
  row: { flexDirection: "row", gap: 12 },
  rowField: { flex: 1, minWidth: 0 },
  section: { gap: 8 },
  sectionCard: {
    backgroundColor: colors.surface,
    borderColor: colors.borderSubtle,
    borderRadius: radii.surface,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 16,
    padding: 16,
  },
  sectionTitle: {
    ...typography.caption,
    color: colors.secondaryText,
    fontWeight: "600",
    paddingHorizontal: 4,
  },
  toggleText: { ...typography.label, color: colors.accent },
  translationFields: {
    borderColor: colors.border,
    borderRadius: radii.surface,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 12,
    padding: 12,
  },
  translationTitle: { ...typography.label, color: colors.primaryText },
  translationToggle: {
    alignSelf: "flex-start",
    justifyContent: "center",
    minHeight: 44,
  },
});
