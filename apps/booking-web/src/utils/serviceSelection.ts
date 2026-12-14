import type {
  PublicBookingService,
  ServiceLocale,
  ServiceTranslation,
} from "@schedule-app/api";

export function getLocalizedServiceContent(
  service: PublicBookingService,
  locale: ServiceLocale,
): ServiceTranslation {
  const translation = service.translations?.[locale];
  return {
    name: translation?.name?.trim() || service.name,
    description: translation?.description?.trim() || service.description,
    category: translation?.category?.trim() || service.category,
  };
}

export function getServiceSelectionSummary(
  services: readonly PublicBookingService[],
) {
  return services.reduce(
    (summary, service) => ({
      durationMinutes: summary.durationMinutes + service.durationMinutes,
      priceAmount: summary.priceAmount + service.priceAmount,
    }),
    { durationMinutes: 0, priceAmount: 0 },
  );
}

/** Lowercase text without diacritics, so "manikura" finds "Manikúra". */
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/** Matches a search query against the service name, category and description. */
export function matchesServiceQuery(
  service: PublicBookingService,
  locale: ServiceLocale,
  query: string,
): boolean {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return true;
  const content = getLocalizedServiceContent(service, locale);
  return normalizeSearchText(
    [content.name, content.category, content.description]
      .filter(Boolean)
      .join(" "),
  ).includes(normalizedQuery);
}

/** Services selected when the page opens: only a master's single service. */
export function getInitialServiceSelection(
  services: readonly PublicBookingService[],
): string[] {
  return services.length === 1 && services[0] ? [services[0].id] : [];
}
