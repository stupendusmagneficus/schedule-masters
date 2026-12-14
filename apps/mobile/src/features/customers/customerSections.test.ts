import { describe, expect, it } from "vitest";
import type { CustomerProfile } from "./customerDirectory";
import {
  buildCustomerSections,
  getCustomerSectionLetter,
} from "./customerSections";

function customer(
  name: string,
  lastVisit: string | null = null,
): CustomerProfile {
  return {
    completed_visits: lastVisit ? 1 : 0,
    email: null,
    id: name,
    last_completed_visit_at: lastVisit,
    name,
    notes: null,
    phone: null,
  } as CustomerProfile;
}

describe("buildCustomerSections", () => {
  it("groups the list A–Z by first letter, case-insensitively", () => {
    const sections = buildCustomerSections(
      [customer("bob"), customer("Anna"), customer("alla"), customer("Bára")],
      "cs",
      "Recent",
    );
    expect(sections.map((section) => section.title)).toEqual(["A", "B"]);
    expect(sections[0].customers.map((item) => item.name)).toEqual([
      "alla",
      "Anna",
    ]);
  });

  it("keeps Cyrillic names under their own letters and others under #", () => {
    const sections = buildCustomerSections(
      [
        customer("Яна"),
        customer("Анна"),
        customer("+420 777"),
        customer("Ola"),
      ],
      "ru",
      "Недавние",
    );
    expect(sections.map((section) => section.title)).toEqual([
      "А",
      "Я",
      "O",
      "#",
    ]);
  });

  it("puts the latest completed visits on top once the list is long", () => {
    const many = Array.from({ length: 8 }, (_, index) =>
      customer(`Client ${index}`),
    );
    const sections = buildCustomerSections(
      [
        ...many,
        customer("Old", "2026-10-01T10:00:00Z"),
        customer("New", "2026-12-12T10:00:00Z"),
      ],
      "en",
      "Recent",
    );
    expect(sections[0].title).toBe("Recent");
    expect(sections[0].customers.map((item) => item.name)).toEqual([
      "New",
      "Old",
    ]);
  });

  it("skips Recent for short lists and while searching", () => {
    const visited = [customer("Ann", "2026-12-12T10:00:00Z")];
    expect(buildCustomerSections(visited, "en", "Recent")[0].title).toBe("A");
    const many = Array.from({ length: 9 }, (_, index) =>
      customer(`C${index}`, "2026-12-12T10:00:00Z"),
    );
    expect(
      buildCustomerSections(many, "en", "Recent", { includeRecent: false })[0]
        .title,
    ).toBe("C");
  });
});

describe("getCustomerSectionLetter", () => {
  it("returns the upper-case first letter or null", () => {
    expect(getCustomerSectionLetter("  éva", "cs")).toBe("É");
    expect(getCustomerSectionLetter("7 Nails", "en")).toBeNull();
    expect(getCustomerSectionLetter("", "en")).toBeNull();
  });
});
