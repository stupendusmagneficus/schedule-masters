import type { PublicBookingService, ServiceLocale } from "@schedule-app/api";
import {
  getLocalizedServiceContent,
  matchesServiceQuery,
} from "./serviceSelection";

export const bookingSteps = ["services", "time", "details"] as const;
export type BookingStep = (typeof bookingSteps)[number];

export function isBookingStep(value: unknown): value is BookingStep {
  return bookingSteps.includes(value as BookingStep);
}

/** Up to this many services the page lists them all, grouped by category. */
export const SMALL_CATALOGUE_SIZE = 8;
/** Recommended services: the master's first services in their own order. */
export const RECOMMENDED_COUNT = 6;

export type ServiceCategory = {
  readonly name: string;
  readonly services: readonly PublicBookingService[];
  readonly minPrice: number;
  readonly currency: string;
};

/** Groups services by localized category, keeping the master's order. */
export function groupServicesByCategory(
  services: readonly PublicBookingService[],
  locale: ServiceLocale,
  fallbackCategory: string,
): ServiceCategory[] {
  const groups = new Map<string, PublicBookingService[]>();
  for (const service of services) {
    const category =
      getLocalizedServiceContent(service, locale).category || fallbackCategory;
    groups.set(category, [...(groups.get(category) ?? []), service]);
  }
  return [...groups.entries()].map(([name, categoryServices]) => ({
    name,
    services: categoryServices,
    minPrice: Math.min(...categoryServices.map((s) => s.priceAmount)),
    currency: categoryServices[0]?.currency ?? "CZK",
  }));
}

export type CatalogueFilter =
  | { readonly kind: "recommended" }
  | { readonly kind: "category"; readonly name: string };

export type CatalogueView =
  | {
      readonly kind: "all";
      readonly categories: readonly ServiceCategory[];
    }
  | {
      readonly kind: "search";
      readonly services: readonly PublicBookingService[];
    }
  | {
      readonly kind: "recommended";
      readonly recommended: readonly PublicBookingService[];
      readonly categories: readonly ServiceCategory[];
    }
  | {
      readonly kind: "category";
      readonly category: ServiceCategory;
    };

/**
 * What the service step shows: a small catalogue is listed in full; a large
 * one starts with recommended services and category rows, a search shows a
 * flat list of matches across all categories.
 */
export function getCatalogueView({
  fallbackCategory,
  filter,
  locale,
  query,
  services,
}: {
  readonly fallbackCategory: string;
  readonly filter: CatalogueFilter;
  readonly locale: ServiceLocale;
  readonly query: string;
  readonly services: readonly PublicBookingService[];
}): CatalogueView {
  if (query.trim()) {
    return {
      kind: "search",
      services: services.filter((service) =>
        matchesServiceQuery(service, locale, query),
      ),
    };
  }
  const categories = groupServicesByCategory(
    services,
    locale,
    fallbackCategory,
  );
  if (!isLargeCatalogue(services)) return { kind: "all", categories };
  if (filter.kind === "category") {
    const category = categories.find((item) => item.name === filter.name);
    if (category) return { kind: "category", category };
  }
  return {
    kind: "recommended",
    recommended: services.slice(0, RECOMMENDED_COUNT),
    categories,
  };
}

export function isLargeCatalogue(
  services: readonly PublicBookingService[],
): boolean {
  return services.length > SMALL_CATALOGUE_SIZE;
}

export type DayPart = "morning" | "afternoon" | "evening";

/** Splits slots into morning (< 12:00), afternoon (< 17:00) and evening. */
export function groupSlotsByDayPart<T extends { readonly startsAt: string }>(
  slots: readonly T[],
  getHour: (slot: T) => number,
): { readonly part: DayPart; readonly slots: readonly T[] }[] {
  const parts: Record<DayPart, T[]> = {
    morning: [],
    afternoon: [],
    evening: [],
  };
  for (const slot of slots) {
    const hour = getHour(slot);
    parts[hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"].push(
      slot,
    );
  }
  return (["morning", "afternoon", "evening"] as const)
    .map((part) => ({ part, slots: parts[part] }))
    .filter((group) => group.slots.length > 0);
}

/** Up to two initials for the master's avatar. */
export function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => [...word][0]?.toUpperCase() ?? "")
    .join("");
}
