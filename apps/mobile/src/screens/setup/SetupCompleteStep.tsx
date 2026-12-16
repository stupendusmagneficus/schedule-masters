import { StyleSheet, Text, View } from "react-native";
import { ActionButton } from "../../components/ActionButton";
import type {
  OnboardingDraft,
  SetupTranslator,
} from "../../features/workspace/setupTypes";
import { colors, radii } from "../../theme/tokens";
import { typography } from "../../theme/typography";
import { buildBookingUrl } from "../../utils/bookingUrl";

type SetupCompleteStepProps = {
  readonly bookingWebUrl: string;
  readonly draft: OnboardingDraft;
  readonly onOpenBooking: () => void;
  readonly onOpenDashboard: () => void;
  readonly onShareLink: () => void;
  readonly t: SetupTranslator;
};

export function SetupCompleteStep({
  bookingWebUrl,
  draft,
  onOpenBooking,
  onOpenDashboard,
  onShareLink,
  t,
}: SetupCompleteStepProps) {
  return (
    <View style={styles.content}>
      <Text style={styles.eyebrow}>✓</Text>
      <Text style={styles.title}>{t("workspace.setupCompleteTitle")}</Text>
      <Text style={styles.description}>
        {t("workspace.setupCompleteDescription")}
      </Text>
      <Text selectable style={styles.bookingUrl}>
        {buildBookingUrl(bookingWebUrl, draft.slug)}
      </Text>
      <ActionButton
        label={t("workspace.setupShareLink")}
        onPress={onShareLink}
        variant="primary"
      />
      <ActionButton
        label={t("workspace.setupOpenDashboard")}
        onPress={onOpenDashboard}
        variant="secondary"
      />
      <ActionButton
        label={t("workspace.setupOpenBooking")}
        onPress={onOpenBooking}
        size="compact"
        variant="quiet"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bookingUrl: { ...typography.label, color: colors.accent },
  content: {
    backgroundColor: colors.surface,
    borderRadius: radii.surface,
    gap: 16,
    padding: 20,
  },
  description: { ...typography.body, color: colors.secondaryText },
  eyebrow: { color: colors.accent, fontSize: 48, fontWeight: "700" },
  title: { ...typography.heading, color: colors.primaryText },
});
