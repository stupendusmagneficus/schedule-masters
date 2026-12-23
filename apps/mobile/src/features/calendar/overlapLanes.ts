export type LaneInput = {
  readonly endMinute: number;
  readonly id: string;
  readonly startMinute: number;
};

export type EventLane = {
  /** 0 for the first card of a group of overlapping cards. */
  readonly lane: number;
  /** How many lanes the overlapping group needs. */
  readonly laneCount: number;
};

/**
 * Places overlapping calendar cards in lanes. A master can confirm a booking
 * on a taken time, so two cards may share minutes. Cards that never touch
 * another card keep lane 0 of 1 and the full width.
 */
export function getEventLanes(
  events: readonly LaneInput[],
): ReadonlyMap<string, EventLane> {
  const sorted = [...events].sort(
    (left, right) =>
      left.startMinute - right.startMinute ||
      right.endMinute - left.endMinute ||
      left.id.localeCompare(right.id),
  );
  const result = new Map<string, EventLane>();
  let group: { id: string; lane: number }[] = [];
  let active: { endMinute: number; lane: number }[] = [];
  let laneCount = 0;
  let groupEnd = Number.NEGATIVE_INFINITY;

  const closeGroup = () => {
    for (const item of group) {
      result.set(item.id, { lane: item.lane, laneCount });
    }
    group = [];
    active = [];
    laneCount = 0;
  };

  for (const event of sorted) {
    if (event.startMinute >= groupEnd) closeGroup();
    // One step right of every card still running, so a later card never
    // covers an earlier one completely.
    active = active.filter((card) => card.endMinute > event.startMinute);
    const lane = Math.max(-1, ...active.map((card) => card.lane)) + 1;
    active.push({ endMinute: event.endMinute, lane });
    laneCount = Math.max(laneCount, lane + 1);
    group.push({ id: event.id, lane });
    groupEnd = Math.max(groupEnd, event.endMinute);
  }
  closeGroup();
  return result;
}

/**
 * Cards in the order they must be drawn: a card in a later lane comes after
 * (and so on top of) the cards it overlaps, also when they start together.
 */
export function inDrawingOrder<T extends { readonly id: string }>(
  events: readonly T[],
  lanes: ReadonlyMap<string, EventLane>,
): T[] {
  // getEventLanes fills the map in this order.
  const order = new Map([...lanes.keys()].map((id, index) => [id, index]));
  return [...events].sort(
    (left, right) => (order.get(left.id) ?? 0) - (order.get(right.id) ?? 0),
  );
}

/** Part of the earlier card that stays visible left of the next one. */
const laneStepPercent = 18;
/** Many overlapping cards share this much, so the last keeps half the column. */
const maxLaneOffsetPercent = 50;

/**
 * Horizontal place of a card as percentages of its column. Later lanes are
 * shifted right and drawn on top: the second card takes 82% of the column
 * (owner decision 23.12) and a strip of the earlier card stays on the left.
 */
export function getLaneFrame(lane: EventLane): {
  readonly leftPercent: number;
  readonly widthPercent: number;
} {
  if (lane.laneCount <= 1) return { leftPercent: 0, widthPercent: 100 };
  const step = Math.min(
    laneStepPercent,
    maxLaneOffsetPercent / (lane.laneCount - 1),
  );
  const leftPercent = Math.round(lane.lane * step * 100) / 100;
  return { leftPercent, widthPercent: 100 - leftPercent };
}
