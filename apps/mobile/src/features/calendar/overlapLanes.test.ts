import { describe, expect, it } from "vitest";

import { getEventLanes, getLaneFrame } from "./overlapLanes";

const event = (id: string, startMinute: number, endMinute: number) => ({
  endMinute,
  id,
  startMinute,
});

describe("getEventLanes", () => {
  it("keeps cards that do not overlap in one full lane", () => {
    const lanes = getEventLanes([event("a", 600, 660), event("b", 660, 720)]);
    expect(lanes.get("a")).toEqual({ lane: 0, laneCount: 1 });
    expect(lanes.get("b")).toEqual({ lane: 0, laneCount: 1 });
  });

  it("puts an overlapping card in the next lane", () => {
    const lanes = getEventLanes([event("b", 615, 765), event("a", 510, 660)]);
    expect(lanes.get("a")).toEqual({ lane: 0, laneCount: 2 });
    expect(lanes.get("b")).toEqual({ lane: 1, laneCount: 2 });
  });

  it("reuses a lane once its card has ended inside the same group", () => {
    const lanes = getEventLanes([
      event("long", 540, 720),
      event("first", 560, 600),
      event("second", 620, 650),
    ]);
    expect(lanes.get("first")).toEqual({ lane: 1, laneCount: 2 });
    expect(lanes.get("second")).toEqual({ lane: 1, laneCount: 2 });
  });

  it("starts a new group after a gap", () => {
    const lanes = getEventLanes([
      event("a", 540, 600),
      event("b", 570, 630),
      event("c", 700, 760),
    ]);
    expect(lanes.get("c")).toEqual({ lane: 0, laneCount: 1 });
  });
});

describe("getLaneFrame", () => {
  it("uses the full width for a single lane", () => {
    expect(getLaneFrame({ lane: 0, laneCount: 1 })).toEqual({
      leftPercent: 0,
      widthPercent: 100,
    });
  });

  it("shifts later lanes right and keeps them to the column edge", () => {
    expect(getLaneFrame({ lane: 1, laneCount: 2 })).toEqual({
      leftPercent: 50,
      widthPercent: 50,
    });
    expect(getLaneFrame({ lane: 1, laneCount: 3 })).toEqual({
      leftPercent: 25,
      widthPercent: 75,
    });
  });
});
