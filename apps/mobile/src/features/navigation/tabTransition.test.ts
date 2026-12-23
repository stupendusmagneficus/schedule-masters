import { describe, expect, it } from "vitest";

import { initialTabState, moveToTab } from "./tabTransition";

describe("moveToTab", () => {
  it("shows the first tab at launch without a transition", () => {
    expect(initialTabState).toEqual({ activeTab: "today", direction: 0 });
  });

  it("brings a tab in from the side it has in the bottom navigation", () => {
    const finances = moveToTab(initialTabState, "finances");
    expect(finances).toEqual({ activeTab: "finances", direction: 1 });
    expect(moveToTab(finances, "calendar")).toEqual({
      activeTab: "calendar",
      direction: -1,
    });
  });

  it("keeps the same state when the tab is already open", () => {
    const calendar = moveToTab(initialTabState, "calendar");
    expect(moveToTab(calendar, "calendar")).toBe(calendar);
  });
});
