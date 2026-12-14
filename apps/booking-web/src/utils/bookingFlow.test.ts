import type { PublicBookingService } from "@schedule-app/api";
import { describe, expect, it } from "vitest";
import {
  getCatalogueView,
  getInitials,
  groupServicesByCategory,
  groupSlotsByDayPart,
  isBookingStep,
} from "./bookingFlow";

function service(
  id: string,
  category: string | null,
  priceAmount = 500,
): PublicBookingService {
  return {
    id,
    name: `Service ${id}`,
    description: null,
    category,
    durationMinutes: 60,
    priceAmount,
    currency: "CZK",
  };
}

const small = [
  service("a", "Nails"),
  service("b", null),
  service("c", "Nails"),
];
const large = Array.from({ length: 12 }, (_, index) =>
  service(String(index), index < 6 ? "Nails" : "Lashes", 300 + index * 10),
);

describe("groupServicesByCategory", () => {
  it("keeps the master's order and names uncategorized services", () => {
    const groups = groupServicesByCategory(small, "en", "Other");
    expect(groups.map((group) => group.name)).toEqual(["Nails", "Other"]);
    expect(groups[0]?.services.map((item) => item.id)).toEqual(["a", "c"]);
  });

  it("reports the lowest price of a category", () => {
    const groups = groupServicesByCategory(large, "en", "Other");
    expect(groups.map((group) => group.minPrice)).toEqual([300, 360]);
  });
});

describe("getCatalogueView", () => {
  const base = { fallbackCategory: "Other", locale: "en" as const };

  it("lists a small catalogue in full", () => {
    const view = getCatalogueView({
      ...base,
      filter: { kind: "recommended" },
      query: "",
      services: small,
    });
    expect(view.kind).toBe("all");
  });

  it("starts a large catalogue with six recommended services", () => {
    const view = getCatalogueView({
      ...base,
      filter: { kind: "recommended" },
      query: "",
      services: large,
    });
    expect(view.kind).toBe("recommended");
    if (view.kind !== "recommended") return;
    expect(view.recommended.map((item) => item.id)).toEqual([
      "0",
      "1",
      "2",
      "3",
      "4",
      "5",
    ]);
    expect(view.categories).toHaveLength(2);
  });

  it("shows one category when it is picked", () => {
    const view = getCatalogueView({
      ...base,
      filter: { kind: "category", name: "Lashes" },
      query: "",
      services: large,
    });
    expect(view.kind === "category" && view.category.services).toHaveLength(6);
  });

  it("searches across all categories", () => {
    const view = getCatalogueView({
      ...base,
      filter: { kind: "category", name: "Lashes" },
      query: "service 1",
      services: large,
    });
    expect(view.kind === "search" && view.services.map((s) => s.id)).toEqual([
      "1",
      "10",
      "11",
    ]);
  });
});

describe("groupSlotsByDayPart", () => {
  it("splits slots into morning, afternoon and evening", () => {
    const slots = [9, 11, 12, 16, 17, 19].map((hour) => ({
      startsAt: String(hour),
    }));
    expect(
      groupSlotsByDayPart(slots, (slot) => Number(slot.startsAt)).map(
        (group) => [group.part, group.slots.length],
      ),
    ).toEqual([
      ["morning", 2],
      ["afternoon", 2],
      ["evening", 2],
    ]);
  });

  it("leaves out empty parts of the day", () => {
    expect(
      groupSlotsByDayPart([{ startsAt: "14" }], () => 14).map((g) => g.part),
    ).toEqual(["afternoon"]);
  });
});

describe("helpers", () => {
  it("builds initials", () => {
    expect(getInitials("Anna Nails Studio")).toBe("AN");
    expect(getInitials("élena")).toBe("É");
  });

  it("recognizes steps", () => {
    expect(isBookingStep("time")).toBe(true);
    expect(isBookingStep("payment")).toBe(false);
  });
});
