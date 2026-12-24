export const lightColors = {
  // Brand green «Хвоя» (owner choice 16.12): deeper than the first #2F7D5C.
  // Text/selection green is a shade darker than the action fill so it passes WCAG AA (4.5:1) on accentSoft and subtle surfaces.
  accent: "#17573F",
  accentPressed: "#124733",
  accentSoft: "#E4EFEA",
  action: "#1A6247",
  actionPressed: "#144E39",
  actionText: "#FFFFFF",
  // Maps to border.control: interactive outlines need stronger contrast than card dividers.
  border: "#7E8983",
  borderSubtle: "#EBEFEC",
  // Hour lines of the frameless day grid: visible on canvas, quieter than border.
  divider: "#DCE2DE",
  canvas: "#F7F8F7",
  danger: "#B42318",
  dangerSoft: "#FEE4E2",
  // Text on danger/alert fills.
  inverse: "#FFFFFF",
  // Translucent veil over content while it reloads.
  loadingVeil: "rgba(255, 255, 255, 0.78)",
  overlay: "rgba(32, 37, 34, 0.32)",
  pendingSoft: "#FFF4D6",
  pendingText: "#8A5A12",
  // Place colours (owner feedback 21.12): the top bar of a calendar card
  // shows where the visit is. Green is the brand accent.
  placeBlue: "#2F64C8",
  placeOrange: "#C8641A",
  placeRaspberry: "#B8326A",
  placeTeal: "#13828A",
  primaryText: "#202522",
  // Top bar of a closed visit (completed, no-show): grey, never a source colour.
  scheduleClosed: "#AEB6B1",
  // Fill of a confirmed booking ahead in the calendar grids: stronger than
  // accentSoft so it stands apart from closed (grey) cards.
  scheduleConfirmed: "#CDE5D8",
  scheduleOnline: "#705983",
  scheduleOnlineSoft: "#F0EDF5",
  secondaryText: "#636C67",
  // Filled selected states (selected day, chosen slot) under actionText.
  selectedFill: "#17573F",
  subtleSurface: "#F0F2F0",
  surface: "#FFFFFF",
};

export type ColorTokens = {
  readonly [Key in keyof typeof lightColors]: string;
};

/**
 * Graphite dark theme (owner choice, 2026-12-11): neutral grey, not black.
 * Every text/background pair keeps WCAG AA contrast.
 */
export const darkColors: ColorTokens = {
  accent: "#79C9A3",
  accentPressed: "#68B892",
  accentSoft: "#27453A",
  action: "#22704F",
  actionPressed: "#1C5E42",
  actionText: "#FFFFFF",
  border: "#7A8085",
  borderSubtle: "#43484C",
  divider: "#3A3F43",
  canvas: "#222426",
  danger: "#FF8A7A",
  dangerSoft: "#4A2B27",
  inverse: "#1A1C1E",
  loadingVeil: "rgba(34, 36, 38, 0.78)",
  overlay: "rgba(0, 0, 0, 0.5)",
  pendingSoft: "#4A3D1F",
  pendingText: "#EBB866",
  placeBlue: "#86AEF2",
  placeOrange: "#F2A462",
  placeRaspberry: "#F08DB5",
  placeTeal: "#6CCAD0",
  primaryText: "#EDEFF0",
  scheduleClosed: "#666C70",
  scheduleConfirmed: "#2C5442",
  scheduleOnline: "#C9B6E0",
  scheduleOnlineSoft: "#3D3548",
  secondaryText: "#B0B6BA",
  selectedFill: "#22704F",
  subtleSurface: "#373B3E",
  surface: "#2D3033",
};

export type ColorSchemeName = "light" | "dark";

/**
 * Active palette. Styles read it when their module loads, so the app entry
 * applies the scheme before importing any screen (see index.ts); the theme
 * follows the iPhone setting at launch.
 */
export const colors: ColorTokens = { ...lightColors };
export let activeColorScheme: ColorSchemeName = "light";

export function applyColorScheme(scheme: ColorSchemeName) {
  activeColorScheme = scheme;
  Object.assign(colors, scheme === "dark" ? darkColors : lightColors);
  Object.assign(shadows.floating, {
    shadowColor: scheme === "dark" ? "#000000" : "#202522",
  });
  Object.assign(shadows.surface, {
    shadowColor: scheme === "dark" ? "#000000" : "#202522",
  });
}

export const radii = {
  control: 999,
  // Text inputs, search boxes and pickers styled as inputs; buttons and chips stay pills.
  field: 8,
  pill: 999,
  surface: 16,
} as const;

export const shadows: Record<
  "floating" | "surface",
  {
    elevation: number;
    shadowColor: string;
    shadowOffset: { height: number; width: number };
    shadowOpacity: number;
    shadowRadius: number;
  }
> = {
  floating: {
    elevation: 2,
    shadowColor: "#202522",
    shadowOffset: { height: 1, width: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  surface: {
    elevation: 0,
    shadowColor: "#202522",
    shadowOffset: { height: 1, width: 0 },
    shadowOpacity: 0.03,
    shadowRadius: 1,
  },
};
