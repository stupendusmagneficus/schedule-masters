import { describe, expect, it } from "vitest";

import { durationFromPickerDate, durationToPickerDate } from "./durationPicker";

describe("duration picker", () => {
  it("shows a minutes draft as hours and minutes on the wheel", () => {
    const date = durationToPickerDate("90");
    expect(date.getHours()).toBe(1);
    expect(date.getMinutes()).toBe(30);
  });

  it("rounds to the 5-minute step and defaults an empty draft to one hour", () => {
    expect(durationToPickerDate("32").getMinutes()).toBe(30);
    expect(durationToPickerDate("").getHours()).toBe(1);
    expect(durationToPickerDate("abc").getHours()).toBe(1);
    const longest = durationToPickerDate("1440");
    expect(longest.getHours() * 60 + longest.getMinutes()).toBe(1435);
  });

  it("reads the chosen hours and minutes back as whole minutes", () => {
    expect(durationFromPickerDate(new Date(2000, 0, 1, 2, 15))).toBe(135);
    expect(durationFromPickerDate(new Date(2000, 0, 1, 0, 0))).toBe(5);
  });
});
