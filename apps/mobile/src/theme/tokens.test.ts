import { afterEach, describe, expect, it } from "vitest";

import {
  applyColorScheme,
  type ColorTokens,
  colors,
  darkColors,
  lightColors,
} from "./tokens";

function luminance(hex: string) {
  const channels = [1, 3, 5].map((start) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(foreground: string, background: string) {
  const [light, dark] = [luminance(foreground), luminance(background)].sort(
    (a, b) => b - a,
  );
  return (light + 0.05) / (dark + 0.05);
}

const textPairs: Array<[keyof ColorTokens, keyof ColorTokens]> = [
  ["primaryText", "canvas"],
  ["primaryText", "surface"],
  ["primaryText", "subtleSurface"],
  ["secondaryText", "canvas"],
  ["secondaryText", "surface"],
  // Closed and unclosed calendar cards.
  ["secondaryText", "subtleSurface"],
  ["pendingText", "subtleSurface"],
  ["accent", "surface"],
  ["accent", "accentSoft"],
  ["actionText", "action"],
  ["actionText", "selectedFill"],
  ["danger", "surface"],
  ["inverse", "danger"],
  ["pendingText", "pendingSoft"],
  // No-show calendar card (week/day grids).
  ["primaryText", "dangerSoft"],
  ["primaryText", "scheduleConfirmed"],
  ["scheduleOnline", "scheduleOnlineSoft"],
];

describe("colour tokens", () => {
  afterEach(() => applyColorScheme("light"));

  it.each([
    ["light", lightColors],
    ["dark", darkColors],
  ] as const)("keeps WCAG AA text contrast in the %s palette", (_, palette) => {
    for (const [foreground, background] of textPairs) {
      expect(
        contrast(palette[foreground], palette[background]),
        `${foreground} on ${background}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("swaps the shared palette in place", () => {
    applyColorScheme("dark");
    expect(colors.canvas).toBe(darkColors.canvas);
    applyColorScheme("light");
    expect(colors.canvas).toBe(lightColors.canvas);
  });
});
