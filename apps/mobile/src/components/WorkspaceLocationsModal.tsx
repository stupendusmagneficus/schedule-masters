import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import type { Database } from "@schedule-app/api";
import type { MessageKey } from "@schedule-app/i18n";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  createWorkspaceLocation,
  deleteWorkspaceLocation,
  type LocationColor,
  type LocationDraft,
  locationColors,
  MAX_LOCATION_NAME_LENGTH,
  MAX_WORKSPACE_LOCATIONS,
  normalizeLocationName,
  suggestLocationColor,
  updateWorkspaceLocation,
  type WorkspaceLocation,
} from "../features/locations/workspaceLocations";
import { getLocationColorValue } from "../theme/locationColors";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";
import { ActionButton } from "./ActionButton";
import { FullscreenModal } from "./FullscreenModal";
import { InfoCard } from "./InfoCard";

type WorkspaceLocationsModalProps = {
  readonly client: SupabaseClient<Database>;
  readonly locations: readonly WorkspaceLocation[];
  readonly onChanged: () => Promise<void>;
  readonly onClose: () => void;
  readonly t: (key: MessageKey) => string;
  readonly visible: boolean;
  readonly workspaceId: string;
};

const colorLabelKeys: Record<LocationColor, MessageKey> = {
  blue: "mobile.placeColorBlue",
  green: "mobile.placeColorGreen",
  orange: "mobile.placeColorOrange",
  raspberry: "mobile.placeColorRaspberry",
  teal: "mobile.placeColorTeal",
};

type Editing = { readonly id: string | null } | null;

/**
 * The master's places (salons): a name and one of five colours each.
 * Optional; bookings may name a place and then show its colour.
 */
export function WorkspaceLocationsModal({
  client,
  locations,
  onChanged,
  onClose,
  t,
  visible,
  workspaceId,
}: WorkspaceLocationsModalProps) {
  const [editing, setEditing] = useState<Editing>(null);
  const [draft, setDraft] = useState<LocationDraft>({
    color: "green",
    name: "",
  });
  const [busy, setBusy] = useState<"delete" | "save" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  useEffect(() => {
    if (!visible) return;
    setEditing(null);
    setError(null);
  }, [visible]);

  function startEdit(location: WorkspaceLocation | null) {
    setEditing({ id: location?.id ?? null });
    setDraft(
      location
        ? { color: location.color, name: location.name }
        : { color: suggestLocationColor(locations), name: "" },
    );
    setConfirmDelete(false);
    setError(null);
  }

  async function save() {
    if (!editing) return;
    if (!normalizeLocationName(draft.name)) {
      setError("mobile.placeNameInvalid");
      return;
    }
    setBusy("save");
    setError(null);
    try {
      if (editing.id) {
        await updateWorkspaceLocation(client, workspaceId, editing.id, draft);
      } else {
        await createWorkspaceLocation(client, workspaceId, draft);
      }
      await onChanged();
      setEditing(null);
    } catch {
      setError("mobile.placeSaveFailed");
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!editing?.id) return;
    setBusy("delete");
    setError(null);
    try {
      await deleteWorkspaceLocation(client, workspaceId, editing.id);
      await onChanged();
      setEditing(null);
    } catch {
      setError("mobile.placeSaveFailed");
    } finally {
      setBusy(null);
    }
  }

  const isEditing = editing !== null;
  const canAdd = locations.length < MAX_WORKSPACE_LOCATIONS;

  return (
    <FullscreenModal
      closeDisabled={busy !== null}
      closeIcon={isEditing ? "chevron-left" : "close"}
      closeLabel={isEditing ? t("common.back") : t("common.close")}
      onClose={isEditing ? () => setEditing(null) : onClose}
      title={
        isEditing
          ? editing.id
            ? t("mobile.placeEdit")
            : t("mobile.placeNew")
          : t("mobile.placesRow")
      }
      visible={visible}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {isEditing ? (
          <>
            <View style={styles.field}>
              <Text style={styles.label}>{t("mobile.placeName")}</Text>
              <TextInput
                accessibilityLabel={t("mobile.placeName")}
                autoFocus={!editing.id}
                maxLength={MAX_LOCATION_NAME_LENGTH}
                onChangeText={(name) => {
                  setDraft((value) => ({ ...value, name }));
                  setError(null);
                }}
                placeholder={t("mobile.placeNamePlaceholder")}
                placeholderTextColor={colors.secondaryText}
                returnKeyType="done"
                style={styles.input}
                value={draft.name}
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>{t("mobile.placeColor")}</Text>
              <View accessibilityRole="radiogroup" style={styles.swatches}>
                {locationColors.map((color) => {
                  const selected = draft.color === color;
                  return (
                    <Pressable
                      accessibilityLabel={t(colorLabelKeys[color])}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      key={color}
                      onPress={() => setDraft((value) => ({ ...value, color }))}
                      style={[styles.swatchRing, selected && styles.selected]}
                    >
                      <View
                        style={[
                          styles.swatch,
                          { backgroundColor: getLocationColorValue(color) },
                        ]}
                      >
                        {selected ? (
                          <MaterialCommunityIcons
                            color={colors.inverse}
                            name="check"
                            size={22}
                          />
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            {error ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {t(error)}
              </Text>
            ) : null}
            <ActionButton
              disabled={busy !== null}
              label={t("common.save")}
              loading={busy === "save"}
              onPress={() => void save()}
              variant="primary"
            />
            {editing.id ? (
              confirmDelete ? (
                <View accessibilityRole="alert" style={styles.confirm}>
                  <Text style={styles.helper}>
                    {t("mobile.placeDeleteConfirm")}
                  </Text>
                  <View style={styles.confirmActions}>
                    <ActionButton
                      disabled={busy !== null}
                      label={t("common.cancel")}
                      onPress={() => setConfirmDelete(false)}
                      style={styles.flex}
                      variant="neutral"
                    />
                    <ActionButton
                      disabled={busy !== null}
                      label={t("common.delete")}
                      loading={busy === "delete"}
                      onPress={() => void remove()}
                      style={styles.flex}
                      variant="destructiveConfirm"
                    />
                  </View>
                </View>
              ) : (
                <ActionButton
                  disabled={busy !== null}
                  label={t("mobile.placeDelete")}
                  onPress={() => setConfirmDelete(true)}
                  variant="destructive"
                />
              )
            ) : null}
          </>
        ) : (
          <>
            <Text style={styles.helper}>{t("mobile.placesHint")}</Text>
            {locations.length > 0 ? (
              <InfoCard style={styles.list}>
                {locations.map((location, index) => (
                  <Pressable
                    accessibilityLabel={`${location.name}, ${t(colorLabelKeys[location.color])}, ${t("mobile.placeEdit")}`}
                    accessibilityRole="button"
                    key={location.id}
                    onPress={() => startEdit(location)}
                    style={({ pressed }) => [
                      styles.row,
                      index > 0 && styles.rowDivider,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View
                      style={[
                        styles.rowDot,
                        {
                          backgroundColor: getLocationColorValue(
                            location.color,
                          ),
                        },
                      ]}
                    />
                    <Text numberOfLines={1} style={styles.rowName}>
                      {location.name}
                    </Text>
                    <MaterialCommunityIcons
                      color={colors.secondaryText}
                      name="chevron-right"
                      size={22}
                    />
                  </Pressable>
                ))}
              </InfoCard>
            ) : (
              <Text style={styles.helper}>{t("mobile.placesEmpty")}</Text>
            )}
            {canAdd ? (
              <ActionButton
                label={t("mobile.placesAdd")}
                onPress={() => startEdit(null)}
                variant="secondary"
              />
            ) : (
              <Text style={styles.helper}>{t("mobile.placeLimit")}</Text>
            )}
          </>
        )}
      </ScrollView>
    </FullscreenModal>
  );
}

const styles = StyleSheet.create({
  confirm: { gap: 12 },
  confirmActions: { flexDirection: "row", gap: 8 },
  content: { gap: 20, padding: 20, paddingBottom: 40 },
  error: { ...typography.caption, color: colors.danger },
  field: { gap: 8 },
  flex: { flex: 1 },
  helper: { ...typography.body, color: colors.secondaryText },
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
  label: {
    ...typography.caption,
    color: colors.primaryText,
    fontWeight: "600",
  },
  list: { padding: 0 },
  pressed: { opacity: 0.7 },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 16,
  },
  rowDivider: {
    borderTopColor: colors.borderSubtle,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowDot: { borderRadius: radii.pill, height: 16, width: 16 },
  rowName: { ...typography.body, color: colors.primaryText, flex: 1 },
  selected: { borderColor: colors.primaryText },
  swatch: {
    alignItems: "center",
    borderRadius: radii.pill,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  swatchRing: {
    borderColor: "transparent",
    borderRadius: radii.pill,
    borderWidth: 2,
    padding: 2,
  },
  swatches: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
});
