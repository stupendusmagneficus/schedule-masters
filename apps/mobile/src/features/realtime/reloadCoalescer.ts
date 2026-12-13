import type { WorkspaceDataResource } from "./workspaceChanges";

export const REALTIME_RELOAD_DEBOUNCE_MS = 400;
export const EXPLICIT_RELOAD_SKIP_WINDOW_MS = 2_000;
// A client's online request can land right after the master's own action;
// missing it would hide a new request until the next reload, so it is never
// skipped (the list is small and cheap to reload).
const NEVER_SKIPPED: ReadonlySet<WorkspaceDataResource> = new Set([
  "bookingRequests",
]);

type Timers = {
  readonly clear: (handle: unknown) => void;
  readonly now: () => number;
  readonly set: (callback: () => void, delayMs: number) => unknown;
};

const defaultTimers: Timers = {
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  now: () => Date.now(),
  set: (callback, delayMs) => setTimeout(callback, delayMs),
};

/**
 * Merges Realtime-triggered reloads per resource.
 *
 * - Events for one resource are debounced, so a burst (several tables for one
 *   booking) reloads once.
 * - A resource whose explicit (user-initiated) reload started within the skip
 *   window of the first event is not reloaded again: the explicit reload
 *   already reads the rows the event reports. Changes from other devices still
 *   arrive because they have no matching explicit reload.
 */
export function createReloadCoalescer(
  run: (resources: readonly WorkspaceDataResource[]) => void,
  {
    debounceMs = REALTIME_RELOAD_DEBOUNCE_MS,
    skipWindowMs = EXPLICIT_RELOAD_SKIP_WINDOW_MS,
    timers = defaultTimers,
  }: {
    readonly debounceMs?: number;
    readonly skipWindowMs?: number;
    readonly timers?: Timers;
  } = {},
) {
  const lastExplicit = new Map<WorkspaceDataResource, number>();
  const pending = new Map<
    WorkspaceDataResource,
    { readonly eventAt: number; readonly handle: unknown }
  >();
  let suppressMarks = 0;

  function fire(resource: WorkspaceDataResource) {
    const entry = pending.get(resource);
    if (!entry) return;
    pending.delete(resource);
    const explicitAt = lastExplicit.get(resource);
    if (
      !NEVER_SKIPPED.has(resource) &&
      explicitAt !== undefined &&
      explicitAt >= entry.eventAt - skipWindowMs
    ) {
      return;
    }
    suppressMarks += 1;
    try {
      run([resource]);
    } finally {
      suppressMarks -= 1;
    }
  }

  return {
    /** Call when a reload of the resource is started by the user or a mutation. */
    markExplicit(resource: WorkspaceDataResource) {
      if (suppressMarks > 0) return;
      lastExplicit.set(resource, timers.now());
    },
    /** Call for every Realtime event. */
    notify(resources: readonly WorkspaceDataResource[]) {
      for (const resource of resources) {
        if (pending.has(resource)) continue;
        pending.set(resource, {
          eventAt: timers.now(),
          handle: timers.set(() => fire(resource), debounceMs),
        });
      }
    },
    cancel() {
      for (const { handle } of pending.values()) timers.clear(handle);
      pending.clear();
    },
  };
}

export type ReloadCoalescer = ReturnType<typeof createReloadCoalescer>;

let realtimeHandler: (resources: readonly WorkspaceDataResource[]) => void =
  () => {};

/**
 * App-wide coalescer: hooks mark their explicit reloads on it and the
 * dashboard routes Realtime events through it.
 */
export const workspaceReloads = createReloadCoalescer((resources) =>
  realtimeHandler(resources),
);

export function setWorkspaceReloadHandler(
  handler: (resources: readonly WorkspaceDataResource[]) => void,
): void {
  realtimeHandler = handler;
}
