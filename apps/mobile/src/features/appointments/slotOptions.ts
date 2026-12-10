/** A master slot; `on_booking_grid` marks times clients can also book online. */
export type MasterSlotOption = {
  readonly starts_at: string;
  readonly ends_at: string;
  readonly on_booking_grid: boolean;
};

export type VisibleSlotOptions<Slot extends MasterSlotOption> = {
  /** Slots to render, in their original order. */
  readonly visible: readonly Slot[];
  /** Whether every quarter-hour slot is shown. */
  readonly showsAllTimes: boolean;
  /** Whether the "other time" / "grid only" toggle makes sense. */
  readonly canToggle: boolean;
  /** No free online-grid time exists, so all times are shown as a fallback. */
  readonly noGridTimes: boolean;
};

/**
 * Masters see the online booking grid first. All quarter-hour times are shown
 * when the master asks for them, when the selected time is off the grid, or
 * when no grid time is free.
 */
export function getVisibleSlotOptions<Slot extends MasterSlotOption>(
  slots: readonly Slot[],
  options: {
    readonly showAllTimes: boolean;
    readonly selectedStartsAt: string;
  },
): VisibleSlotOptions<Slot> {
  const gridSlots = slots.filter((slot) => slot.on_booking_grid);
  const offGridCount = slots.length - gridSlots.length;
  const noGridTimes = slots.length > 0 && gridSlots.length === 0;
  const selectedOffGrid = slots.some(
    (slot) =>
      !slot.on_booking_grid &&
      sameInstant(slot.starts_at, options.selectedStartsAt),
  );
  const showsAllTimes =
    noGridTimes ||
    offGridCount === 0 ||
    options.showAllTimes ||
    selectedOffGrid;

  return {
    canToggle: !noGridTimes && offGridCount > 0 && !selectedOffGrid,
    noGridTimes,
    showsAllTimes,
    visible: showsAllTimes ? slots : gridSlots,
  };
}

function sameInstant(left: string, right: string): boolean {
  if (!left || !right) return false;
  const leftTime = Date.parse(left);
  const rightTime = Date.parse(right);
  return Number.isFinite(leftTime) && leftTime === rightTime;
}

type RpcResult<Row> = {
  readonly data: readonly Row[] | null;
  readonly error: { readonly code?: string; readonly message: string } | null;
};

/**
 * Loads slot options and falls back to the older quarter-hour RPC while the
 * backend migration is not deployed yet. Legacy rows count as grid times, so
 * the app then behaves exactly as before: every quarter-hour time, no toggle.
 */
export async function loadSlotOptionsWithFallback(
  loadOptions: () => PromiseLike<RpcResult<MasterSlotOption>>,
  loadLegacy: () => PromiseLike<
    RpcResult<{ readonly starts_at: string; readonly ends_at: string }>
  >,
): Promise<MasterSlotOption[]> {
  const options = await loadOptions();
  if (!options.error) return [...(options.data ?? [])];
  if (options.error.code !== missingRpcErrorCode) {
    throw new Error(options.error.message);
  }
  const legacy = await loadLegacy();
  if (legacy.error) throw new Error(legacy.error.message);
  return (legacy.data ?? []).map((slot) => ({
    ends_at: slot.ends_at,
    on_booking_grid: true,
    starts_at: slot.starts_at,
  }));
}

// PostgREST: function not found in the schema cache.
const missingRpcErrorCode = "PGRST202";
