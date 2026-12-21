import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import type { Database } from "@schedule-app/api";
import { formatDuration } from "@schedule-app/i18n";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { Pressable, Share, StyleSheet, Text, View } from "react-native";
import { ActionButton } from "../../components/ActionButton";
import { DashboardPageHeader } from "../../components/DashboardPageHeader";
import { DeleteAccountCard } from "../../components/DeleteAccountCard";
import { EetSettingsModal } from "../../components/EetSettingsModal";
import { InfoCard } from "../../components/InfoCard";
import { LocalePicker } from "../../components/LocalePicker";
import { PublicPageModal } from "../../components/PublicPageModal";
import { ServiceCatalogRow } from "../../components/ServiceCatalogRow";
import {
  SettingsGroup,
  SettingsRow,
  SettingsToggleRow,
} from "../../components/SettingsList";
import { WorkspaceLocationsModal } from "../../components/WorkspaceLocationsModal";
import { WorkspaceSettingsModal } from "../../components/WorkspaceSettingsModal";
import {
  type EetSettings,
  getEetSettings,
} from "../../features/eet/eetSettings";
import { useWorkspaceLocations } from "../../features/locations/WorkspaceLocationsContext";
import type { NotificationsRowState } from "../../features/notifications/masterPushState";
import {
  defaultMasterPushPreferences,
  useMasterPushPreferences,
} from "../../features/notifications/useMasterPushPreferences";
import type { ServiceCatalogController } from "../../features/services/useServiceCatalog";
import { summarizePublicPage } from "../../features/workspace/publicPageProfile";
import { summarizeWorkingHours } from "../../features/workspace/workingHoursSummary";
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
  /** Called after the master actually sent the booking link from the share sheet. */
  readonly onLinkShared?: () => void;
  readonly onSignOut: () => void;
  readonly onWorkspaceSaved: () => void;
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
  onLinkShared,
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
  const [isPublicPageVisible, setPublicPageVisible] = useState(false);
  const [shareFailed, setShareFailed] = useState(false);
  const [isEetVisible, setEetVisible] = useState(false);
  const [eetSettings, setEetSettings] = useState<EetSettings | null>(null);
  const [isPlacesVisible, setPlacesVisible] = useState(false);
  const places = useWorkspaceLocations();
  const workingHours = summarizeWorkingHours(
    workspace.availabilityRules,
    locale,
  );

  async function shareBookingLink() {
    setShareFailed(false);
    try {
      const result = await Share.share({ message: bookingUrl });
      if (result.action !== Share.dismissedAction) onLinkShared?.();
    } catch {
      setShareFailed(true);
    }
  }

  const dayPushes = useMasterPushPreferences({
    client,
    enabled: notificationsState === "on",
    workspaceId: workspace.id,
  });
  const dayPushPreferences =
    dayPushes.preferences ?? defaultMasterPushPreferences;
  const notificationsValue =
    notificationsState === "on"
      ? t("mobile.notificationsOn")
      : t("mobile.notificationsOff");
  const onNotificationsPress =
    notificationsState === "undetermined"
      ? onEnableNotifications
      : () => void openSystemSettings();
  const canEditWorkspace = canManageWorkspace && Boolean(client);
  const openWorkspaceSettings = canEditWorkspace
    ? () => setWorkspaceSettingsVisible(true)
    : undefined;

  useEffect(() => {
    if (!client || !canManageWorkspace) return;
    let active = true;
    getEetSettings(client, workspace.id)
      .then((settings) => {
        if (active) setEetSettings(settings);
      })
      // A failed load leaves the row "Off"; opening it shows an empty form.
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [client, canManageWorkspace, workspace.id]);

  const openPublicPage = canEditWorkspace
    ? () => setPublicPageVisible(true)
    : undefined;

  // Grouped list like iOS Settings (pilot feedback 13.12, items 4 and 6):
  // whole rows are the tap targets, Services lead "My business", and the
  // booking link has one main action.
  return (
    <View style={styles.content}>
      <DashboardPageHeader title={t("mobile.profile")} />
      <InfoCard style={styles.identityCard}>
        <Pressable
          accessibilityLabel={
            canEditWorkspace
              ? `${workspace.name}, ${t("workspace.settingsEdit")}`
              : workspace.name
          }
          accessibilityRole={canEditWorkspace ? "button" : undefined}
          disabled={!canEditWorkspace}
          onPress={openWorkspaceSettings}
          style={({ pressed }) => [
            styles.identityRow,
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.iconCircle}>
            <MaterialCommunityIcons
              color={colors.accent}
              name="storefront-outline"
              size={24}
            />
          </View>
          <View style={styles.headingText}>
            <Text numberOfLines={2} style={styles.workspaceName}>
              {workspace.name}
            </Text>
            <Text style={styles.helper}>
              {workingHours
                ? t("mobile.profileWorkingHours").replace(
                    "{hours}",
                    workingHours,
                  )
                : t("mobile.profileWorkingDays").replace("{count}", "0")}
            </Text>
          </View>
          {canEditWorkspace ? (
            <MaterialCommunityIcons
              color={colors.secondaryText}
              name="chevron-right"
              size={22}
            />
          ) : null}
        </Pressable>
      </InfoCard>

      <InfoCard style={styles.linkCard}>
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
            style={styles.shareButton}
            variant="primary"
          />
          <Pressable
            accessibilityLabel={t("mobile.profileOpenBooking")}
            accessibilityRole="button"
            onPress={onOpenBookingLink}
            style={({ pressed }) => [
              styles.openButton,
              pressed && styles.pressed,
            ]}
          >
            <MaterialCommunityIcons
              color={colors.accent}
              name="open-in-new"
              size={22}
            />
          </Pressable>
        </View>
        {shareFailed ? (
          <Text accessibilityRole="alert" style={styles.shareError}>
            {t("mobile.profileShareFailed")}
          </Text>
        ) : null}
      </InfoCard>

      <SettingsGroup title={t("mobile.profileGroupBusiness")}>
        <ServiceCatalogRow
          controller={serviceCatalog}
          editable={canManageServices}
          locale={locale}
          t={t}
          workspaceBookingIntervalMinutes={workspace.bookingIntervalMinutes}
        />
        <SettingsRow
          icon="timer-outline"
          label={t("mobile.profileBookingIntervalRow")}
          onPress={openWorkspaceSettings}
          value={formatDuration(workspace.bookingIntervalMinutes, locale)}
        />
        <SettingsRow
          icon="card-account-details-outline"
          label={t("workspace.publicPageGroup")}
          onPress={openPublicPage}
          value={summarizePublicPage(workspace) || t("workspace.publicNotSet")}
        />
        <SettingsRow
          icon="map-marker-outline"
          label={t("mobile.placesRow")}
          onPress={canEditWorkspace ? () => setPlacesVisible(true) : undefined}
          value={
            places.locations.length > 0
              ? String(places.locations.length)
              : t("mobile.placesNone")
          }
        />
        <SettingsRow
          icon="cash-register"
          label={t("mobile.eetRow")}
          onPress={canEditWorkspace ? () => setEetVisible(true) : undefined}
          value={eetSettings?.enabled ? t("mobile.eetOn") : t("mobile.eetOff")}
          valueTone={eetSettings?.enabled ? "accent" : "default"}
        />
      </SettingsGroup>

      {notificationsState !== "unavailable" ? (
        <SettingsGroup
          footer={
            notificationsState === "on"
              ? undefined
              : notificationsState === "denied"
                ? t("mobile.notificationsDeniedHint")
                : t("mobile.notificationsDescription")
          }
          title={t("mobile.profileGroupApp")}
        >
          <SettingsRow
            icon="bell-outline"
            label={t("mobile.notificationsTitle")}
            onPress={onNotificationsPress}
            value={notificationsValue}
            valueTone={notificationsState === "on" ? "accent" : "default"}
          />
          {/* Rows render before the switches load (disabled, server
              defaults) so the group never grows under the master's finger. */}
          {notificationsState === "on" ? (
            <SettingsToggleRow
              description={t("mobile.notificationsMorningSummaryHint")}
              disabled={!dayPushes.preferences}
              icon="weather-sunset-up"
              label={t("mobile.notificationsMorningSummary")}
              onValueChange={(value) =>
                dayPushes.change({ morningSummary: value })
              }
              value={dayPushPreferences.morningSummary}
            />
          ) : null}
          {notificationsState === "on" ? (
            <SettingsToggleRow
              description={t("mobile.notificationsCloseDayHint")}
              disabled={!dayPushes.preferences}
              icon="check-circle-outline"
              label={t("mobile.notificationsCloseDay")}
              onValueChange={(value) => dayPushes.change({ closeDay: value })}
              value={dayPushPreferences.closeDay}
            />
          ) : null}
        </SettingsGroup>
      ) : null}

      <InfoCard style={styles.languageCard}>
        <Text style={styles.sectionTitle}>{t("common.language")}</Text>
        <LocalePicker locale={locale} onLocaleChange={onLocaleChange} />
      </InfoCard>

      {signOutFailed ? (
        <Text accessibilityRole="alert" style={styles.signOutError}>
          {t("auth.signOutFailed")}
        </Text>
      ) : null}
      <SettingsGroup>
        <SettingsRow
          icon="logout"
          label={t("mobile.signOut")}
          loading={isSigningOut}
          onPress={onSignOut}
          tone="danger"
        />
      </SettingsGroup>

      {client ? <DeleteAccountCard client={client} t={t} /> : null}

      {canEditWorkspace && client ? (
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
      {canEditWorkspace && client ? (
        <PublicPageModal
          client={client}
          onClose={() => setPublicPageVisible(false)}
          onSaved={onWorkspaceSaved}
          t={t}
          visible={isPublicPageVisible}
          workspace={workspace}
        />
      ) : null}
      {canEditWorkspace && client ? (
        <WorkspaceLocationsModal
          client={client}
          locations={places.locations}
          onChanged={places.reload}
          onClose={() => setPlacesVisible(false)}
          t={t}
          visible={isPlacesVisible}
          workspaceId={workspace.id}
        />
      ) : null}
      {canEditWorkspace && client ? (
        <EetSettingsModal
          client={client}
          locale={locale}
          onClose={() => setEetVisible(false)}
          onSaved={setEetSettings}
          settings={eetSettings}
          t={t}
          visible={isEetVisible}
          workspaceId={workspace.id}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20 },
  identityCard: { padding: 0 },
  identityRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    minHeight: 72,
    padding: 16,
  },
  iconCircle: {
    alignItems: "center",
    backgroundColor: colors.accentSoft,
    borderRadius: radii.pill,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  headingText: { flex: 1, gap: 2 },
  workspaceName: { ...typography.section, color: colors.primaryText },
  sectionTitle: { ...typography.section, color: colors.primaryText },
  helper: { ...typography.caption, color: colors.secondaryText },
  bookingUrl: {
    ...typography.label,
    color: colors.accent,
    fontWeight: "700",
    marginTop: 4,
  },
  languageCard: { gap: 12 },
  linkCard: { gap: 4 },
  linkActions: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
  },
  openButton: {
    alignItems: "center",
    borderColor: colors.border,
    borderRadius: radii.control,
    borderWidth: 1,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  pressed: { opacity: 0.7 },
  shareButton: { flex: 1 },
  shareError: { ...typography.caption, color: colors.danger, marginTop: 8 },
  signOutError: { ...typography.body, color: colors.danger },
});
