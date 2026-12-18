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
  let laneEnds: number[] = [];
  let groupEnd = Number.NEGATIVE_INFINITY;

  const closeGroup = () => {
    for (const item of group) {
      result.set(item.id, { lane: item.lane, laneCount: laneEnds.length });
    }
    group = [];
    laneEnds = [];
  };

  for (const event of sorted) {
    if (event.startMinute >= groupEnd) closeGroup();
    let lane = laneEnds.findIndex((end) => end <= event.startMinute);
    if (lane < 0) {
      lane = laneEnds.length;
      laneEnds.push(event.endMinute);
    } else {
      laneEnds[lane] = event.endMinute;
    }
    group.push({ id: event.id, lane });
    groupEnd = Math.max(groupEnd, event.endMinute);
  }
  closeGroup();
  return result;
}

/**
 * Horizontal place of a card as percentages of its column. Later lanes are
 * shifted right and drawn on top, so the earlier card stays readable on the
 * left, like the overlapping cards in Altegio.
 */
export function getLaneFrame(lane: EventLane): {
  readonly leftPercent: number;
  readonly widthPercent: number;
} {
  if (lane.laneCount <= 1) return { leftPercent: 0, widthPercent: 100 };
  const step = 50 / (lane.laneCount - 1);
  const leftPercent = Math.round(lane.lane * step * 100) / 100;
  return { leftPercent, widthPercent: 100 - leftPercent };
}
