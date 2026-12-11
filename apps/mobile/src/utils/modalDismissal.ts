type Schedule = (callback: () => void, delayMs: number) => unknown;
type Cancel = (handle: unknown) => void;

/**
 * Tracks one close of a native modal and reports when it is fully gone.
 *
 * On iOS a new modal must not be presented while another one is still being
 * dismissed: UIKit ignores the second presentation and the invisible first
 * modal keeps swallowing touches, which looks like a frozen app. The native
 * `onDismiss` event is the reliable signal; the fallback timer covers
 * platforms or React Native versions where it never fires.
 */
export function createModalDismissal(
  onDismissed: () => void,
  fallbackMs: number,
  schedule: Schedule = (callback, delayMs) => setTimeout(callback, delayMs),
  cancel: Cancel = (handle) =>
    clearTimeout(handle as ReturnType<typeof setTimeout>),
) {
  let settled = false;
  const handle = schedule(settle, fallbackMs);

  function settle() {
    if (settled) return;
    settled = true;
    cancel(handle);
    onDismissed();
  }

  return {
    /** Native modal reported that it is gone. */
    settle,
    /** The modal reopened before it finished closing; report nothing. */
    abandon() {
      if (settled) return;
      settled = true;
      cancel(handle);
    },
  };
}
