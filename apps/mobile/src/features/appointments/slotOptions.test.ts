import { describe, expect, it, vi } from "vitest";

import {
  getVisibleSlotOptions,
  loadSlotOptionsWithFallback,
  type MasterSlotOption,
} from "./slotOptions";

function slot(time: string, onGrid: boolean): MasterSlotOption {
  return {
    ends_at: `2030-01-03T${time}:00.000Z`,
    on_booking_grid: onGrid,
    starts_at: `2030-01-03T${time}:00.000Z`,
  };
}

const slots = [
  slot("09:00", true),
  slot("09:15", false),
  slot("09:30", false),
  slot("10:30", true),
];

describe("getVisibleSlotOptions", () => {
  it("shows only online-grid times by default", () => {
    const result = getVisibleSlotOptions(slots, {
      selectedStartsAt: "",
      showAllTimes: false,
    });
    expect(result.visible.map((item) => item.starts_at)).toEqual([
      "2030-01-03T09:00:00.000Z",
      "2030-01-03T10:30:00.000Z",
    ]);
    expect(result).toMatchObject({
      canToggle: true,
      noGridTimes: false,
      showsAllTimes: false,
    });
  });

  it("shows every quarter-hour time on request", () => {
    const result = getVisibleSlotOptions(slots, {
      selectedStartsAt: "",
      showAllTimes: true,
    });
    expect(result.visible).toHaveLength(4);
    expect(result).toMatchObject({ canToggle: true, showsAllTimes: true });
  });

  it("keeps an off-grid selection visible and locks the toggle", () => {
    const result = getVisibleSlotOptions(slots, {
      selectedStartsAt: "2030-01-03T10:15:00+01:00",
      showAllTimes: false,
    });
    expect(result.visible).toHaveLength(4);
    expect(result).toMatchObject({ canToggle: false, showsAllTimes: true });
  });

  it("falls back to every time when no grid time is free", () => {
    const result = getVisibleSlotOptions(
      [slot("09:15", false), slot("09:30", false)],
      { selectedStartsAt: "", showAllTimes: false },
    );
    expect(result.visible).toHaveLength(2);
    expect(result).toMatchObject({
      canToggle: false,
      noGridTimes: true,
      showsAllTimes: true,
    });
  });

  it("hides the toggle when every time is on the grid", () => {
    const result = getVisibleSlotOptions([slot("09:00", true)], {
      selectedStartsAt: "",
      showAllTimes: false,
    });
    expect(result).toMatchObject({ canToggle: false, noGridTimes: false });
  });

  it("returns nothing for an empty day", () => {
    const result = getVisibleSlotOptions([], {
      selectedStartsAt: "",
      showAllTimes: false,
    });
    expect(result.visible).toEqual([]);
    expect(result.noGridTimes).toBe(false);
  });
});

describe("loadSlotOptionsWithFallback", () => {
  const legacyRow = {
    ends_at: "2030-01-03T10:00:00.000Z",
    starts_at: "2030-01-03T09:15:00.000Z",
  };

  it("returns grid-flagged options from the new RPC", async () => {
    const options = [slot("09:00", true), slot("09:15", false)];
    const legacy = vi.fn();
    await expect(
      loadSlotOptionsWithFallback(
        async () => ({ data: options, error: null }),
        legacy,
      ),
    ).resolves.toEqual(options);
    expect(legacy).not.toHaveBeenCalled();
  });

  it("falls back to the legacy RPC when the new one is not deployed", async () => {
    await expect(
      loadSlotOptionsWithFallback(
        async () => ({
          data: null,
          error: { code: "PGRST202", message: "Could not find the function" },
        }),
        async () => ({ data: [legacyRow], error: null }),
      ),
    ).resolves.toEqual([{ ...legacyRow, on_booking_grid: true }]);
  });

  it("surfaces other errors without calling the legacy RPC", async () => {
    const legacy = vi.fn();
    await expect(
      loadSlotOptionsWithFallback(
        async () => ({
          data: null,
          error: { code: "42501", message: "Workspace access denied" },
        }),
        legacy,
      ),
    ).rejects.toThrow("Workspace access denied");
    expect(legacy).not.toHaveBeenCalled();
  });
});
