/** The bottom navigation tabs, left to right. */
export const mobileTabs = [
  "today",
  "calendar",
  "customers",
  "finances",
  "profile",
] as const;

export type MobileTab = (typeof mobileTabs)[number];

/** Side a new screen comes from: 1 right, -1 left, 0 shown at once. */
export type TransitionDirection = -1 | 0 | 1;

export type TabState = {
  readonly activeTab: MobileTab;
  readonly direction: TransitionDirection;
};

export const initialTabState: TabState = { activeTab: "today", direction: 0 };

export function moveToTab(state: TabState, nextTab: MobileTab): TabState {
  if (nextTab === state.activeTab) return state;
  const movesRight =
    mobileTabs.indexOf(nextTab) > mobileTabs.indexOf(state.activeTab);
  return { activeTab: nextTab, direction: movesRight ? 1 : -1 };
}
