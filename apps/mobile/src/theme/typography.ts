export const typography = {
  body: {
    fontSize: 16,
    lineHeight: 24,
  },
  // Single-line inputs: iOS draws a TextInput's lineHeight above the baseline,
  // which pushes the text below the vertical centre of the field.
  input: {
    fontSize: 16,
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
  },
  display: {
    fontSize: 32,
    fontWeight: "700",
    lineHeight: 38,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.8,
    lineHeight: 16,
  },
  heading: {
    fontSize: 28,
    fontWeight: "700",
    lineHeight: 34,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 18,
  },
  metric: {
    fontSize: 24,
    fontWeight: "700",
    lineHeight: 29,
  },
  metadata: {
    fontSize: 14,
    lineHeight: 20,
  },
  section: {
    fontSize: 20,
    fontWeight: "700",
    lineHeight: 26,
  },
} as const;
