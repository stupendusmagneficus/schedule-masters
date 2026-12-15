import type { Database } from "@schedule-app/api";
import type { MessageKey, SupportedLocale } from "@schedule-app/i18n";
import { formatDate } from "@schedule-app/i18n";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getDocumentAsync } from "expo-document-picker";
import { useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  createEetDraft,
  type EetDraftError,
  type EetEnvironment,
  type EetSaveError,
  type EetSettings,
  type EetSettingsDraft,
  type EetUploadError,
  readFileAsBase64,
  saveEetSettings,
  uploadEetCertificate,
  validateEetDraft,
} from "../features/eet/eetSettings";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import { ActionButton } from "./ActionButton";
import { FullscreenModal } from "./FullscreenModal";
import { InfoCard } from "./InfoCard";

type EetSettingsModalProps = {
  readonly client: SupabaseClient<Database>;
  readonly locale: SupportedLocale;
  readonly onClose: () => void;
  readonly onSaved: (settings: EetSettings) => void;
  readonly settings: EetSettings | null;
  readonly t: (key: MessageKey) => string;
  readonly visible: boolean;
  readonly workspaceId: string;
};

const draftErrorKeys: Record<EetDraftError, MessageKey> = {
  eic: "mobile.eetEicInvalid",
  unitId: "mobile.eetUnitInvalid",
};

const saveErrorKeys: Record<EetSaveError, MessageKey> = {
  certificateExpired: "mobile.eetCertificateExpired",
  certificateMismatch: "mobile.eetErrorCertificateMismatch",
  certificateRequired: "mobile.eetEnabledHint",
  failed: "workspace.settingsSaveFailed",
};

const uploadErrorKeys: Record<EetUploadError, MessageKey> = {
  certificateExpired: "mobile.eetCertificateExpired",
  failed: "mobile.eetCertificateFailed",
  settingsRequired: "mobile.eetCertificateFailed",
  wrongFileOrPassword: "mobile.eetCertificateWrong",
};

const environments: readonly {
  readonly key: MessageKey;
  readonly value: EetEnvironment;
}[] = [
  { key: "mobile.eetEnvironmentProduction", value: "production" },
  { key: "mobile.eetEnvironmentPlayground", value: "playground" },
];

/**
 * EET setup: tax ID, premises number, the cash-register certificate and the
 * switch that starts sending contact payments.
 */
export function EetSettingsModal({
  client,
  locale,
  onClose,
  onSaved,
  settings,
  t,
  visible,
  workspaceId,
}: EetSettingsModalProps) {
  const [draft, setDraft] = useState<EetSettingsDraft>(() =>
    createEetDraft(settings),
  );
  const [current, setCurrent] = useState<EetSettings | null>(settings);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"save" | "upload" | null>(null);
  const [message, setMessage] = useState<{
    readonly key: MessageKey;
    readonly isError: boolean;
  } | null>(null);

  useEffect(() => {
    if (!visible) return;
    setDraft(createEetDraft(settings));
    setCurrent(settings);
    setPassword("");
    setMessage(null);
  }, [visible, settings]);

  function change(patch: Partial<EetSettingsDraft>) {
    setDraft((value) => ({ ...value, ...patch }));
    setMessage(null);
  }

  async function save(next: EetSettingsDraft): Promise<EetSettings | null> {
    const draftError = validateEetDraft(next);
    if (draftError) {
      setMessage({ isError: true, key: draftErrorKeys[draftError] });
      return null;
    }
    const result = await saveEetSettings(client, workspaceId, next);
    if ("error" in result) {
      setMessage({ isError: true, key: saveErrorKeys[result.error] });
      return null;
    }
    setCurrent(result.settings);
    onSaved(result.settings);
    return result.settings;
  }

  async function handleSave() {
    setBusy("save");
    try {
      if (await save(draft)) onClose();
    } finally {
      setBusy(null);
    }
  }

  async function handleUpload() {
    setMessage(null);
    const picked = await getDocumentAsync({
      copyToCacheDirectory: true,
      multiple: false,
      type: ["application/x-pkcs12", "*/*"],
    });
    if (picked.canceled || !picked.assets[0]) return;
    setBusy("upload");
    try {
      // The certificate is stored against saved settings; keep EET off until
      // the master turns it on with the certificate in place.
      const saved = await save({
        ...draft,
        enabled: current?.enabled ?? false,
      });
      if (!saved) return;
      const p12 = await readFileAsBase64(picked.assets[0].uri);
      const result = await uploadEetCertificate(
        client,
        workspaceId,
        p12,
        password,
      );
      if ("error" in result) {
        setMessage({ isError: true, key: uploadErrorKeys[result.error] });
        return;
      }
      const updated: EetSettings = {
        ...saved,
        certificateEic: result.eic,
        certificateNotAfter: result.notAfter,
        hasCertificate: true,
      };
      setCurrent(updated);
      onSaved(updated);
      setPassword("");
      setMessage({ isError: false, key: "mobile.eetCertificateUploaded" });
    } catch {
      setMessage({ isError: true, key: "mobile.eetCertificateFailed" });
    } finally {
      setBusy(null);
    }
  }

  const certificateText =
    current?.hasCertificate && current.certificateEic
      ? t("mobile.eetCertificateValid")
          .replace("{eic}", current.certificateEic)
          .replace(
            "{date}",
            current.certificateNotAfter
              ? formatDate(new Date(current.certificateNotAfter), locale, {
                  dateStyle: "medium",
                })
              : "",
          )
      : t("mobile.eetCertificateNone");

  return (
    <FullscreenModal
      closeDisabled={busy !== null}
      closeIcon="close"
      closeLabel={t("common.cancel")}
      footer={
        <View style={styles.footer}>
          {message ? (
            <Text
              accessibilityRole="alert"
              style={message.isError ? styles.error : styles.success}
            >
              {t(message.key)}
            </Text>
          ) : null}
          <ActionButton
            disabled={busy !== null}
            label={t("workspace.settingsSave")}
            loading={busy === "save"}
            loadingLabel={t("workspace.settingsSaving")}
            onPress={() => void handleSave()}
            variant="primary"
          />
        </View>
      }
      onClose={onClose}
      title={t("mobile.eetTitle")}
      visible={visible}
    >
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.content}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.description}>{t("mobile.eetDescription")}</Text>

        <View style={styles.field}>
          <Text style={styles.label}>{t("mobile.eetEicLabel")}</Text>
          <TextInput
            accessibilityLabel={t("mobile.eetEicLabel")}
            autoCapitalize="characters"
            autoCorrect={false}
            onChangeText={(eic) => change({ eic })}
            placeholder="CZ12345678"
            placeholderTextColor={colors.secondaryText}
            style={styles.input}
            value={draft.eic}
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>{t("mobile.eetUnitLabel")}</Text>
          <TextInput
            accessibilityLabel={t("mobile.eetUnitLabel")}
            keyboardType="number-pad"
            onChangeText={(unitId) => change({ unitId })}
            style={styles.input}
            value={draft.unitId}
          />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>{t("mobile.eetEnvironmentLabel")}</Text>
          <View accessibilityRole="radiogroup" style={styles.chips}>
            {environments.map((option) => {
              const selected = draft.environment === option.value;
              return (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  key={option.value}
                  onPress={() => change({ environment: option.value })}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      selected && styles.chipTextSelected,
                    ]}
                  >
                    {t(option.key)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <InfoCard>
          <Text style={styles.sectionTitle}>
            {t("mobile.eetCertificateTitle")}
          </Text>
          <Text style={styles.value}>{certificateText}</Text>
          <Text style={styles.hint}>{t("mobile.eetCertificateHint")}</Text>
          <TextInput
            accessibilityLabel={t("mobile.eetCertificatePassword")}
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={(value) => {
              setPassword(value);
              setMessage(null);
            }}
            placeholder={t("mobile.eetCertificatePassword")}
            placeholderTextColor={colors.secondaryText}
            secureTextEntry
            style={[styles.input, styles.passwordInput]}
            textContentType="password"
            value={password}
          />
          <ActionButton
            disabled={busy !== null}
            label={t("mobile.eetCertificatePick")}
            loading={busy === "upload"}
            onPress={() => void handleUpload()}
            variant="secondary"
          />
        </InfoCard>

        <View style={styles.toggleRow}>
          <View style={styles.toggleText}>
            <Text style={styles.label}>{t("mobile.eetEnabledLabel")}</Text>
            <Text style={styles.hint}>{t("mobile.eetEnabledHint")}</Text>
          </View>
          <Switch
            accessibilityLabel={t("mobile.eetEnabledLabel")}
            disabled={busy !== null}
            onValueChange={(enabled) => change({ enabled })}
            trackColor={{ false: colors.border, true: colors.accent }}
            value={draft.enabled}
          />
        </View>
      </ScrollView>
    </FullscreenModal>
  );
}

const styles = StyleSheet.create({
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
  content: { gap: 20, padding: 20, paddingBottom: 32 },
  description: { ...typography.body, color: colors.secondaryText },
  error: { ...typography.caption, color: colors.danger },
  field: { gap: 8 },
  footer: { gap: 8 },
  hint: { ...typography.caption, color: colors.secondaryText },
  input: {
    ...typography.input,
    borderColor: colors.border,
    borderRadius: radii.control,
    borderWidth: StyleSheet.hairlineWidth,
    color: colors.primaryText,
    minHeight: 52,
    paddingHorizontal: 16,
  },
  label: { ...typography.label, color: colors.primaryText },
  passwordInput: { marginVertical: 12 },
  sectionTitle: {
    ...typography.section,
    color: colors.primaryText,
    marginBottom: 8,
  },
  success: { ...typography.caption, color: colors.secondaryText },
  toggleRow: { alignItems: "center", flexDirection: "row", gap: 12 },
  toggleText: { flex: 1, gap: 2 },
  value: { ...typography.body, color: colors.primaryText, marginBottom: 4 },
});
