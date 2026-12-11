import { describe, expect, it, vi } from "vitest";

import { createModalDismissal } from "./modalDismissal";

describe("createModalDismissal", () => {
  it("reports once when the native dismissal arrives first", () => {
    vi.useFakeTimers();
    const onDismissed = vi.fn();
    const dismissal = createModalDismissal(onDismissed, 600);

    dismissal.settle();
    dismissal.settle();
    vi.advanceTimersByTime(1000);

    expect(onDismissed).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("falls back to the timer when no native dismissal arrives", () => {
    vi.useFakeTimers();
    const onDismissed = vi.fn();
    createModalDismissal(onDismissed, 600);

    vi.advanceTimersByTime(599);
    expect(onDismissed).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onDismissed).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("reports nothing when the modal reopens before closing", () => {
    vi.useFakeTimers();
    const onDismissed = vi.fn();
    const dismissal = createModalDismissal(onDismissed, 600);

    dismissal.abandon();
    dismissal.settle();
    vi.advanceTimersByTime(1000);

    expect(onDismissed).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});
