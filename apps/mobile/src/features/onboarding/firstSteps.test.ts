import { describe, expect, it, vi } from "vitest";

vi.mock("../../lib/platformStorage", () => ({
  platformStorage: { getItem: () => null, setItem: () => undefined },
}));

import {
  getFirstSteps,
  shouldShowFirstSteps,
  shouldShowPushPrimer,
} from "./firstSteps";
import { loadFirstStepsState, saveFirstStepsState } from "./firstStepsStorage";

const fresh = {
  hasSharedLink: false,
  publicAddress: null,
  pushStatus: "undetermined" as const,
  serviceCount: 1,
};

describe("first steps", () => {
  it("lists the four steps for a new master on a phone", () => {
    expect(getFirstSteps(fresh)).toEqual([
      { id: "shareLink", done: false },
      { id: "services", done: false },
      { id: "publicPage", done: false },
      { id: "notifications", done: false },
    ]);
  });

  it("marks steps done from the master's data", () => {
    const steps = getFirstSteps({
      hasSharedLink: true,
      publicAddress: "Vinohradská 1, Praha",
      pushStatus: "granted",
      serviceCount: 3,
    });
    expect(steps.every((step) => step.done)).toBe(true);
    expect(shouldShowFirstSteps(steps, false)).toBe(false);
  });

  it("leaves out notifications where pushes are unavailable", () => {
    const steps = getFirstSteps({ ...fresh, pushStatus: "unavailable" });
    expect(steps.map((step) => step.id)).not.toContain("notifications");
  });

  it("hides the card once dismissed", () => {
    expect(shouldShowFirstSteps(getFirstSteps(fresh), true)).toBe(false);
    expect(shouldShowFirstSteps(getFirstSteps(fresh), false)).toBe(true);
  });
});

describe("first steps storage", () => {
  it("round-trips the state and survives broken data", async () => {
    const memory = new Map<string, string>();
    const storage = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memory.set(key, value);
      },
    };
    expect(await loadFirstStepsState("w1", storage)).toEqual({
      dismissed: false,
      hasSharedLink: false,
      pushPrimerDismissedAt: null,
    });
    const saved = {
      dismissed: false,
      hasSharedLink: true,
      pushPrimerDismissedAt: "2026-12-16T10:00:00.000Z",
    };
    await saveFirstStepsState("w1", saved, storage);
    expect(await loadFirstStepsState("w1", storage)).toEqual(saved);
    memory.set("schedule-masters.first-steps.w2", "{broken");
    expect((await loadFirstStepsState("w2", storage)).dismissed).toBe(false);
  });
});

describe("push primer", () => {
  const now = new Date("2026-12-16T10:00:00Z");

  it("shows only while the system has not asked yet", () => {
    expect(shouldShowPushPrimer("undetermined", null, now)).toBe(true);
    expect(shouldShowPushPrimer("granted", null, now)).toBe(false);
    expect(shouldShowPushPrimer("denied", null, now)).toBe(false);
    expect(shouldShowPushPrimer("unavailable", null, now)).toBe(false);
  });

  it("waits a week after Not now", () => {
    expect(
      shouldShowPushPrimer("undetermined", "2026-12-12T10:00:00Z", now),
    ).toBe(false);
    expect(
      shouldShowPushPrimer("undetermined", "2026-12-09T10:00:00Z", now),
    ).toBe(true);
  });
});
