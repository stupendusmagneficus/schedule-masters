import { describe, expect, it } from "vitest";

import { areTabPropsEqual } from "./memoWhileHidden";

describe("areTabPropsEqual", () => {
  it("skips re-renders while the tab is hidden, whatever changed", () => {
    expect(
      areTabPropsEqual(
        { count: 1, visible: false },
        { count: 2, visible: false },
      ),
    ).toBe(true);
  });

  it("re-renders a tab that is being shown even if only visibility changed", () => {
    const props = { count: 1 };
    expect(
      areTabPropsEqual(
        { ...props, visible: false },
        { ...props, visible: true },
      ),
    ).toBe(false);
  });

  it("re-renders a visible tab only when a prop changed", () => {
    const handler = () => {};
    expect(
      areTabPropsEqual({ handler, visible: true }, { handler, visible: true }),
    ).toBe(true);
    expect(
      areTabPropsEqual(
        { handler, visible: true },
        { handler: () => {}, visible: true },
      ),
    ).toBe(false);
  });
});
