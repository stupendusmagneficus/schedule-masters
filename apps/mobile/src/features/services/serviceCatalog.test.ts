import { describe, expect, it } from "vitest";
import type { Service } from "../../types";
import {
  capitalizeFirstLetter,
  createServiceDraft,
  filterServices,
  getServiceCategories,
  groupServicesByCategory,
  planCategoryOrder,
  type ServiceDraft,
  validateServiceDraft,
} from "./serviceCatalog";

const validDraft: ServiceDraft = {
  bufferAfterMinutes: "10",
  bufferBeforeMinutes: "5",
  currency: "CZK",
  category: "Nails",
  description: "Gel manicure with a clean finish.",
  durationMinutes: "90",
  name: "Gel manicure",
  priceAmount: "700",
  sortOrder: "0",
};

const services: Service[] = [
  {
    archived_at: null,
    buffer_after_minutes: 0,
    buffer_before_minutes: 0,
    category: "Manikúra",
    currency: "CZK",
    description: "Gelové nehty",
    duration_minutes: 90,
    id: "gel",
    is_active: true,
    name: "Gelová manikúra",
    price_amount: 900,
    sort_order: 0,
  },
  {
    archived_at: null,
    buffer_after_minutes: 0,
    buffer_before_minutes: 0,
    category: null,
    currency: "CZK",
    description: null,
    duration_minutes: 45,
    id: "classic",
    is_active: true,
    name: "Klasická manikúra",
    price_amount: 500,
    sort_order: 1,
  },
  {
    archived_at: "2026-10-01T00:00:00Z",
    buffer_after_minutes: 0,
    buffer_before_minutes: 0,
    category: "Pedikúra",
    currency: "CZK",
    description: "Starší služba",
    duration_minutes: 60,
    id: "old",
    is_active: false,
    name: "Odstranění",
    price_amount: 300,
    sort_order: 2,
  },
];

describe("service catalog validation", () => {
  it("accepts a complete service draft", () => {
    expect(validateServiceDraft(validDraft)).toBeNull();
  });

  it("requires a non-empty bounded name", () => {
    expect(validateServiceDraft({ ...validDraft, name: " " })).toBe("name");
    expect(validateServiceDraft({ ...validDraft, name: "x".repeat(121) })).toBe(
      "name",
    );
  });

  it("validates duration, buffers, and price", () => {
    // An add-on may take no time of its own.
    expect(
      validateServiceDraft({ ...validDraft, durationMinutes: "0" }),
    ).toBeNull();
    for (const durationMinutes of ["", "-5", "1441"]) {
      expect(validateServiceDraft({ ...validDraft, durationMinutes })).toBe(
        "durationMinutes",
      );
    }
    expect(
      validateServiceDraft({ ...validDraft, bufferAfterMinutes: "241" }),
    ).toBe("bufferAfterMinutes");
    expect(validateServiceDraft({ ...validDraft, priceAmount: "-1" })).toBe(
      "priceAmount",
    );
  });

  it("accepts only Czech crowns and euros", () => {
    expect(validateServiceDraft({ ...validDraft, currency: "cz" })).toBe(
      "currency",
    );
    expect(validateServiceDraft({ ...validDraft, currency: "USD" })).toBe(
      "currency",
    );
    expect(validateServiceDraft({ ...validDraft, currency: "CZK" })).toBeNull();
    expect(validateServiceDraft({ ...validDraft, currency: "eur" })).toBeNull();
  });

  it("accepts an empty or five-minute booking step up to seven hours", () => {
    expect(
      validateServiceDraft({ ...validDraft, bookingIntervalMinutes: "" }),
    ).toBeNull();
    expect(
      validateServiceDraft({ ...validDraft, bookingIntervalMinutes: "60" }),
    ).toBeNull();
    for (const value of ["7", "0", "425", "abc"]) {
      expect(
        validateServiceDraft({ ...validDraft, bookingIntervalMinutes: value }),
      ).toBe("bookingIntervalMinutes");
    }
  });

  it("maps the service booking step to the draft", () => {
    const base: Service = {
      archived_at: null,
      buffer_after_minutes: 0,
      buffer_before_minutes: 0,
      currency: "CZK",
      description: null,
      duration_minutes: 60,
      id: "service-id",
      is_active: true,
      name: "Manicure",
      price_amount: 800,
      sort_order: 0,
    };
    expect(createServiceDraft(base).bookingIntervalMinutes).toBe("");
    expect(
      createServiceDraft({ ...base, booking_interval_minutes: 30 })
        .bookingIntervalMinutes,
    ).toBe("30");
  });

  it("maps an existing service to an editable draft", () => {
    const service: Service = {
      archived_at: null,
      buffer_after_minutes: 10,
      buffer_before_minutes: 5,
      currency: "CZK",
      description: "Gel manicure with a clean finish.",
      duration_minutes: 90,
      id: "service-id",
      is_active: true,
      name: "Gel manicure",
      price_amount: 700,
      sort_order: 0,
    };
    expect(createServiceDraft(service)).toMatchObject({
      durationMinutes: "90",
      name: "Gel manicure",
      priceAmount: "700",
    });
  });
});

describe("service catalog filtering", () => {
  it("searches locally by service name and description", () => {
    expect(
      filterServices(services, {
        category: null,
        query: " GELOVÉ ",
        status: "active",
      }).map(({ id }) => id),
    ).toEqual(["gel"]);
    expect(
      filterServices(services, {
        category: null,
        query: "starší",
        status: "archived",
      }).map(({ id }) => id),
    ).toEqual(["old"]);
    expect(
      filterServices(services, {
        category: null,
        query: "gelova manikura",
        status: "active",
      }).map(({ id }) => id),
    ).toEqual(["gel"]);
  });

  it("filters by category and includes uncategorized services", () => {
    expect(
      filterServices(services, {
        category: "Manikúra",
        query: "",
        status: "active",
      }).map(({ id }) => id),
    ).toEqual(["gel"]);
    expect(
      filterServices(services, {
        category: "",
        query: "",
        status: "active",
      }).map(({ id }) => id),
    ).toEqual(["classic"]);
  });

  it("returns unique categories in a stable localized order", () => {
    expect(getServiceCategories([...services, services[0]])).toEqual([
      "Manikúra",
      "Pedikúra",
    ]);
  });

  it("keeps filtering bounded catalogs of fifty services", () => {
    const catalog = Array.from({ length: 50 }, (_, index) => ({
      ...services[0],
      id: `service-${index}`,
      name: `Manicure ${index}`,
    }));

    expect(
      filterServices(catalog, {
        category: "Manikúra",
        query: "manicure",
        status: "active",
      }),
    ).toHaveLength(50);
  });
});

describe("capitalizeFirstLetter", () => {
  it("capitalizes only the first letter, in any alphabet", () => {
    expect(capitalizeFirstLetter("gel manicure")).toBe("Gel manicure");
    expect(capitalizeFirstLetter("педикюр без покрытия")).toBe(
      "Педикюр без покрытия",
    );
    expect(capitalizeFirstLetter("úprava obočí")).toBe("Úprava obočí");
    expect(capitalizeFirstLetter("SPA")).toBe("SPA");
    expect(capitalizeFirstLetter("")).toBe("");
  });
});

describe("service categories", () => {
  const make = (
    id: string,
    category: string | null,
    sortOrder: number,
  ): Service => ({
    archived_at: null,
    buffer_after_minutes: 0,
    buffer_before_minutes: 0,
    category,
    currency: "CZK",
    description: null,
    duration_minutes: 60,
    id,
    is_active: true,
    name: id,
    price_amount: 100,
    sort_order: sortOrder,
  });
  const catalog = [
    make("gel", "Nails", 0),
    make("brows", "Brows", 1),
    make("plain", null, 2),
    make("french", " Nails ", 3),
  ];

  it("groups in list order and keeps uncategorized last", () => {
    expect(
      groupServicesByCategory(catalog).map((group) => [
        group.category,
        group.services.map((service) => service.id),
      ]),
    ).toEqual([
      ["Nails", ["gel", "french"]],
      ["Brows", ["brows"]],
      ["", ["plain"]],
    ]);
  });

  it("renumbers sort orders to follow a new category order", () => {
    expect(planCategoryOrder(catalog, ["Brows", "Nails", ""])).toEqual([
      { id: "brows", sortOrder: 0 },
      { id: "gel", sortOrder: 1000 },
      { id: "french", sortOrder: 1010 },
      { id: "plain", sortOrder: 2000 },
    ]);
  });

  it("returns no changes when the order is already stored", () => {
    const stored = [make("a", "A", 0), make("b", "B", 1000)];
    expect(planCategoryOrder(stored, ["A", "B"])).toEqual([]);
  });
});
