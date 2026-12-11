export const colors = {
  // Text/selection green is a shade darker than the action fill so it passes WCAG AA (4.5:1) on accentSoft and subtle surfaces.
  accent: "#2A7454",
  accentPressed: "#256246",
  accentSoft: "#E8F2ED",
  action: "#2F7D5C",
  actionPressed: "#256246",
  actionText: "#FFFFFF",
  // Maps to border.control: interactive outlines need stronger contrast than card dividers.
  border: "#7E8983",
  borderSubtle: "#EBEFEC",
  // Hour lines of the frameless day grid: visible on canvas, quieter than border.
  divider: "#DCE2DE",
  canvas: "#F7F8F7",
  danger: "#B42318",
  dangerSoft: "#FEE4E2",
  inverse: "#FFFFFF",
  overlay: "rgba(32, 37, 34, 0.32)",
  pendingSoft: "#FFF4D6",
  pendingText: "#8A5A12",
  primaryText: "#202522",
  scheduleOnline: "#705983",
  scheduleOnlineSoft: "#F0EDF5",
  secondaryText: "#636C67",
  subtleSurface: "#F0F2F0",
  surface: "#FFFFFF",
} as const;

export const radii = {
  control: 999,
  pill: 999,
  surface: 16,
} as const;

export const shadows = {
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
} as const;
