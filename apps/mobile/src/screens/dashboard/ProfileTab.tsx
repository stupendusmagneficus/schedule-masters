import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import type { Database } from "@schedule-app/api";
import { formatDuration } from "@schedule-app/i18n";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useState } from "react";
import { Share, StyleSheet, Text, View } from "react-native";
import { ActionButton } from "../../components/ActionButton";
import { DashboardPageHeader } from "../../components/DashboardPageHeader";
import { DeleteAccountCard } from "../../components/DeleteAccountCard";
import { InfoCard } from "../../components/InfoCard";
import { LocalePicker } from "../../components/LocalePicker";
import { ServiceCatalogCard } from "../../components/ServiceCatalogCard";
import { WorkspaceSettingsModal } from "../../components/WorkspaceSettingsModal";
import type { NotificationsRowState } from "../../features/notifications/masterPushState";
import type { ServiceCatalogController } from "../../features/services/useServiceCatalog";
import { summarizeWorkingHours } from "../../features/workspace/workingHoursSummary";
import type { WorkspaceSettingsDraft } from "../../features/workspace/workspaceSettings";
import { openSystemSettings } from "../../lib/pushNotifications";
import { colors, radii } from "../../theme/tokens";
import { typography } from "../../theme/typography";
import type { Workspace } from "../../types";
import type { DashboardTabProps } from "./types";

type ProfileTabProps = DashboardTabProps & {
  readonly canManageWorkspace: boolean;
  readonly canManageServices: boolean;
  readonly client: SupabaseClient<Database> | null;
  readonly isSigningOut: boolean;
  readonly notificationsState: NotificationsRowState;
  readonly onEnableNotifications: () => void;
  readonly onLocaleChange: (locale: DashboardTabProps["locale"]) => void;
  readonly onOpenBookingLink: () => void;
  readonly onSignOut: () => void;
  readonly onWorkspaceSaved: (draft: WorkspaceSettingsDraft) => void;
  readonly bookingUrl: string;
  readonly signOutFailed: boolean;
  readonly serviceCatalog: ServiceCatalogController;
  readonly workspace: Workspace;
};

export function ProfileTab({
  canManageWorkspace,
  canManageServices,
  client,
  isSigningOut,
  locale,
  notificationsState,
  onEnableNotifications,
  onLocaleChange,
  onOpenBookingLink,
  onSignOut,
  onWorkspaceSaved,
  bookingUrl,
  signOutFailed,
  serviceCatalog,
  t,
  workspace,
}: ProfileTabProps) {
  const [isWorkspaceSettingsVisible, setWorkspaceSettingsVisible] =
    useState(false);
  const [shareFailed, setShareFailed] = useState(false);
  const workingHours = summarizeWorkingHours(
    workspace.availabilityRules,
    locale,
  );

  async function shareBookingLink() {
    setShareFailed(false);
    try {
      await Share.share({ message: bookingUrl });
    } catch {
      setShareFailed(true);
    }
  }

  return (
    <View style={styles.content}>
      <DashboardPageHeader title={t("mobile.profile")} />
      <InfoCard style={styles.workspaceCard}>
        <View style={styles.cardHeading}>
          <View style={styles.iconCircle}>
            <MaterialCommunityIcons
              color={colors.accent}
              name="storefront-outline"
              size={22}
            />
          </View>
          <View style={styles.headingText}>
            <Text style={styles.sectionTitle}>{workspace.name}</Text>
            <Text style={styles.helper}>
              {workingHours
                ? t("mobile.profileWorkingHours").replace(
                    "{hours}",
                    workingHours,
                  )
                : t("mobile.profileWorkingDays").replace("{count}", "0")}
            </Text>
            <Text style={styles.helper}>
              {t("mobile.profileBookingInterval").replace(
                "{duration}",
                formatDuration(workspace.bookingIntervalMinutes, locale),
              )}
            </Text>
          </View>
        </View>
        {canManageWorkspace && client ? (
          <ActionButton
            label={t("workspace.settingsEdit")}
            onPress={() => setWorkspaceSettingsVisible(true)}
            size="compact"
            variant="secondary"
          />
        ) : null}
      </InfoCard>

      <ServiceCatalogCard
        controller={serviceCatalog}
        editable={canManageServices}
        locale={locale}
        t={t}
      />

      <InfoCard>
        <Text style={styles.sectionTitle}>{t("mobile.publicBookingLink")}</Text>
        <Text selectable style={styles.bookingUrl}>
          {bookingUrl}
        </Text>
        <Text style={styles.helper}>
          {t("mobile.publicBookingDescription")}
        </Text>
        <View style={styles.linkActions}>
          <ActionButton
            label={t("mobile.profileShareBooking")}
            onPress={() => void shareBookingLink()}
            size="compact"
            variant="primary"
          />
          <ActionButton
            label={t("mobile.profileOpenBooking")}
            onPress={onOpenBookingLink}
            size="compact"
            variant="secondary"
          />
        </View>
        {shareFailed ? (
          <Text accessibilityRole="alert" style={styles.shareError}>
            {t("mobile.profileShareFailed")}
          </Text>
        ) : null}
      </InfoCard>

      {notificationsState !== "unavailable" ? (
        <InfoCard>
          <View style={styles.notificationsHeading}>
            <Text style={styles.sectionTitle}>
              {t("mobile.notificationsTitle")}
            </Text>
            <Text
              style={[
                styles.notificationsStatus,
                notificationsState === "on" && styles.notificationsStatusOn,
              ]}
            >
              {notificationsState === "on"
                ? t("mobile.notificationsOn")
                : t("mobile.notificationsOff")}
            </Text>
          </View>
          <Text style={styles.helper}>
            {notificationsState === "denied"
              ? t("mobile.notificationsDeniedHint")
              : t("mobile.notificationsDescription")}
          </Text>
          {notificationsState === "denied" ? (
            <ActionButton
              label={t("mobile.notificationsOpenSettings")}
              onPress={() => void openSystemSettings()}
              size="compact"
              variant="secondary"
            />
          ) : null}
          {notificationsState === "undetermined" ? (
            <ActionButton
              label={t("mobile.notificationsEnable")}
              onPress={onEnableNotifications}
              size="compact"
              variant="primary"
            />
          ) : null}
        </InfoCard>
      ) : null}

      <InfoCard>
        <Text style={styles.sectionTitle}>{t("common.language")}</Text>
        <LocalePicker locale={locale} onLocaleChange={onLocaleChange} />
      </InfoCard>

      {client ? <DeleteAccountCard client={client} t={t} /> : null}

      {signOutFailed ? (
        <Text accessibilityRole="alert" style={styles.signOutError}>
          {t("auth.signOutFailed")}
        </Text>
      ) : null}
      <ActionButton
        disabled={isSigningOut}
        label={t("mobile.signOut")}
        loading={isSigningOut}
        loadingLabel={t("common.loading")}
        onPress={onSignOut}
        variant="neutral"
      />
      {canManageWorkspace && client ? (
        <WorkspaceSettingsModal
          client={client}
          closeIcon="close"
          locale={locale}
          onClose={() => setWorkspaceSettingsVisible(false)}
          onSaved={onWorkspaceSaved}
          t={t}
          visible={isWorkspaceSettingsVisible}
          workspace={workspace}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  workspaceCard: { gap: 16 },
  cardHeading: { alignItems: "flex-start", flexDirection: "row", gap: 12 },
  iconCircle: {
    alignItems: "center",
    backgroundColor: colors.accentSoft,
    borderRadius: radii.pill,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  headingText: { flex: 1, gap: 4 },
  sectionTitle: { ...typography.section, color: colors.primaryText },
  notificationsHeading: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  notificationsStatus: {
    ...typography.label,
    color: colors.secondaryText,
  },
  notificationsStatusOn: { color: colors.accent },
  helper: { ...typography.caption, color: colors.secondaryText },
  bookingUrl: {
    ...typography.label,
    color: colors.accent,
    fontWeight: "700",
    marginTop: 4,
  },
  linkActions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  shareError: { ...typography.caption, color: colors.danger, marginTop: 8 },
  signOutError: { ...typography.body, color: colors.danger },
});
