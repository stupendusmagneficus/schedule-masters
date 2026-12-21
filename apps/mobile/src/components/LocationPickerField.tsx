import type { MessageKey } from "@schedule-app/i18n";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { WorkspaceLocation } from "../features/locations/workspaceLocations";
import { getLocationColorValue } from "../theme/locationColors";
import { colors, radii } from "../theme/tokens";
import { typography } from "../theme/typography";

type LocationPickerFieldProps = {
  readonly disabled?: boolean;
  readonly hint?: string;
  readonly locations: readonly WorkspaceLocation[];
  readonly onChange: (locationId: string | null) => void;
  readonly t: (key: MessageKey) => string;
  readonly value: string | null;
};

/**
 * Optional place of a booking: "Not set" or one of the master's places,
 * each with its colour. Renders nothing while the master has no places.
 */
export function LocationPickerField({
  disabled = false,
  hint,
  locations,
  onChange,
  t,
  value,
}: LocationPickerFieldProps) {
  if (locations.length === 0) return null;
  const options = [
    { color: null, id: null, name: t("mobile.placeNoneOption") },
    ...locations,
  ];

  return (
    <View style={styles.root}>
      <Text style={styles.label}>{t("mobile.placeField")}</Text>
      <View accessibilityRole="radiogroup" style={styles.options}>
        {options.map((option) => {
          const selected = option.id === value;
          return (
            <Pressable
              accessibilityLabel={option.name}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected, disabled }}
              disabled={disabled}
              key={option.id ?? "none"}
              onPress={() => onChange(option.id)}
              style={({ pressed }) => [
                styles.chip,
                selected && styles.chipSelected,
                pressed && styles.pressed,
                disabled && styles.disabled,
              ]}
            >
              {option.color ? (
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: getLocationColorValue(option.color) },
                  ]}
                />
              ) : null}
              <Text
                numberOfLines={1}
                style={[styles.chipText, selected && styles.chipTextSelected]}
              >
                {option.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignItems: "center",
    borderColor: colors.border,
    borderRadius: radii.control,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 8,
    maxWidth: "100%",
    minHeight: 44,
    paddingHorizontal: 14,
  },
  chipSelected: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
    borderWidth: 1.5,
  },
  chipText: { ...typography.label, color: colors.primaryText, flexShrink: 1 },
  chipTextSelected: { color: colors.accent, fontWeight: "700" },
  disabled: { opacity: 0.5 },
  dot: { borderRadius: radii.pill, height: 12, width: 12 },
  hint: { ...typography.caption, color: colors.secondaryText },
  label: {
    ...typography.caption,
    color: colors.primaryText,
    fontWeight: "600",
  },
  options: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pressed: { opacity: 0.7 },
  root: { gap: 8 },
});
