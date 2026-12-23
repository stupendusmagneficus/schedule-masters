import { describe, expect, it } from "vitest";

import { getEventLanes, getLaneFrame, inDrawingOrder } from "./overlapLanes";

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

  it("puts a card right of the one it overlaps even when the first lane is free", () => {
    const lanes = getEventLanes([
      event("a", 540, 600),
      event("b", 570, 720),
      event("c", 600, 660),
    ]);
    expect(lanes.get("b")).toEqual({ lane: 1, laneCount: 3 });
    expect(lanes.get("c")).toEqual({ lane: 2, laneCount: 3 });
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

  it("gives the second of two overlapping cards 82% of the column", () => {
    expect(getLaneFrame({ lane: 0, laneCount: 2 })).toEqual({
      leftPercent: 0,
      widthPercent: 100,
    });
    expect(getLaneFrame({ lane: 1, laneCount: 2 })).toEqual({
      leftPercent: 18,
      widthPercent: 82,
    });
  });

  it("keeps the second card just as wide when a third one overlaps", () => {
    expect(getLaneFrame({ lane: 1, laneCount: 3 }).widthPercent).toBe(82);
    expect(getLaneFrame({ lane: 2, laneCount: 3 }).widthPercent).toBe(64);
  });

  it("never makes the last card narrower than half of the column", () => {
    expect(getLaneFrame({ lane: 5, laneCount: 6 })).toEqual({
      leftPercent: 50,
      widthPercent: 50,
    });
  });
});

describe("inDrawingOrder", () => {
  it("draws the narrower card last when two cards start together", () => {
    const events = [event("short", 600, 630), event("long", 600, 720)];
    const lanes = getEventLanes(events);
    expect(inDrawingOrder(events, lanes).map(({ id }) => id)).toEqual([
      "long",
      "short",
    ]);
  });
});
