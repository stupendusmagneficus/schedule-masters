import type { MessageKey } from "@schedule-app/i18n";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { mobileEnv } from "../../config/env";
import type {
  OnboardingDraft,
  SetupTranslator,
} from "../../features/workspace/setupTypes";
import { colors, radii } from "../../theme/tokens";
import { typography } from "../../theme/typography";
import { buildBookingUrl } from "../../utils/bookingUrl";
import {
  normalizeBookingSlug,
  normalizeBookingSlugInput,
  suggestBookingSlug,
} from "../../utils/slug";

type MasterInfoStepProps = {
  readonly draft: OnboardingDraft;
  readonly errorKey?: MessageKey;
  readonly onChange: (patch: Partial<OnboardingDraft>) => void;
  readonly t: SetupTranslator;
};

export function MasterInfoStep({
  draft,
  errorKey,
  onChange,
  t,
}: MasterInfoStepProps) {
  return (
    <View style={styles.content}>
      <Text style={styles.stepTitle}>{t("workspace.setupStepMaster")}</Text>
      <Text style={styles.stepDescription}>
        {t("workspace.setupStepMasterDescription")}
      </Text>
      <Text style={styles.label}>{t("workspace.namePlaceholder")} *</Text>
      <TextInput
        autoCapitalize="words"
        onChangeText={(value) => {
          // Keep suggesting the link from the name until the master edits the link.
          const followsName =
            !draft.slug || draft.slug === suggestBookingSlug(draft.name);
          onChange(
            followsName
              ? { name: value, slug: suggestBookingSlug(value) }
              : { name: value },
          );
        }}
        placeholder={t("workspace.namePlaceholder")}
        style={styles.input}
        value={draft.name}
      />
      <Text style={styles.label}>{t("workspace.slugPlaceholder")} *</Text>
      <TextInput
        autoCapitalize="none"
        autoCorrect={false}
        onBlur={() => onChange({ slug: normalizeBookingSlug(draft.slug) })}
        onChangeText={(value) =>
          onChange({ slug: normalizeBookingSlugInput(value) })
        }
        placeholder={t("workspace.slugPlaceholder")}
        style={styles.input}
        value={draft.slug}
      />
      <Text style={styles.hint}>{t("workspace.slugHint")}</Text>
      {draft.slug && mobileEnv.bookingWebUrl ? (
        <View style={styles.preview}>
          <Text style={styles.previewLabel}>
            {t("workspace.slugPreviewLabel")}
          </Text>
          <Text selectable style={styles.previewUrl}>
            {buildBookingUrl(mobileEnv.bookingWebUrl, draft.slug)}
          </Text>
        </View>
      ) : null}
      {errorKey === "workspace.setupInvalidSlug" && (
        <Text accessibilityRole="alert" style={styles.error}>
          {t(errorKey)}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    backgroundColor: colors.surface,
    borderRadius: radii.surface,
    gap: 16,
    padding: 20,
  },
  error: { ...typography.caption, color: colors.danger },
  hint: { ...typography.caption, color: colors.secondaryText, marginTop: -8 },
  preview: {
    backgroundColor: colors.subtleSurface,
    borderRadius: radii.surface,
    gap: 2,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  previewLabel: { ...typography.caption, color: colors.secondaryText },
  previewUrl: { ...typography.label, color: colors.accent },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.borderSubtle,
    borderRadius: radii.control,
    borderWidth: 1,
    fontSize: typography.body.fontSize,
    height: 48,
    paddingHorizontal: 12,
    paddingVertical: 0,
    textAlignVertical: "center",
  },
  label: {
    ...typography.label,
    color: colors.primaryText,
    marginBottom: -8,
  },
  stepDescription: { ...typography.body, color: colors.secondaryText },
  stepTitle: { ...typography.section, color: colors.primaryText },
});
