import type { PublicBookingService } from "@schedule-app/api";
import type { MessageKey, SupportedLocale } from "@schedule-app/i18n";
import { formatCurrency, formatDuration } from "@schedule-app/i18n";
import { useRef, useState } from "react";
import {
  type CatalogueFilter,
  getCatalogueView,
  groupServicesByCategory,
  isLargeCatalogue,
} from "../utils/bookingFlow";
import { getLocalizedServiceContent } from "../utils/serviceSelection";

type PublicServicePickerProps = {
  readonly locale: SupportedLocale;
  readonly onToggleService: (serviceId: string) => void;
  readonly selectedServiceIds: readonly string[];
  readonly services: readonly PublicBookingService[];
  readonly t: (key: MessageKey) => string;
};

/**
 * Service catalogue of the first booking step. Small catalogues are listed in
 * full; large ones get category chips, recommended services and category
 * rows so a client reaches any of ~100 services in one or two taps.
 */
export function PublicServicePicker({
  locale,
  onToggleService,
  selectedServiceIds,
  services,
  t,
}: PublicServicePickerProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<CatalogueFilter>({
    kind: "recommended",
  });
  const catalogueRef = useRef<HTMLDivElement>(null);
  const fallbackCategory = t("booking.categoryOther");
  const view = getCatalogueView({
    fallbackCategory,
    filter,
    locale,
    query,
    services,
  });
  const showChips = isLargeCatalogue(services) && !query.trim();
  const chipCategories = showChips
    ? groupServicesByCategory(services, locale, fallbackCategory)
    : [];

  function pickFilter(next: CatalogueFilter) {
    setFilter(next);
    catalogueRef.current?.scrollIntoView({ block: "start" });
  }

  const row = (service: PublicBookingService) => (
    <ServiceRow
      key={service.id}
      locale={locale}
      onToggle={onToggleService}
      selected={selectedServiceIds.includes(service.id)}
      service={service}
    />
  );

  return (
    <div className="catalogue" ref={catalogueRef}>
      <div className="catalogue-controls">
        <label
          className="service-search-label"
          htmlFor="booking-service-search"
        >
          <span className="visually-hidden">{t("booking.searchServices")}</span>
          <input
            autoComplete="off"
            enterKeyHint="search"
            id="booking-service-search"
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("booking.searchServices")}
            type="search"
            value={query}
          />
        </label>
        {showChips ? (
          <div className="category-chips">
            <button
              aria-pressed={filter.kind === "recommended"}
              className="category-chip"
              onClick={() => pickFilter({ kind: "recommended" })}
              type="button"
            >
              {t("booking.recommended")}
            </button>
            {chipCategories.map((category) => (
              <button
                aria-pressed={
                  filter.kind === "category" && filter.name === category.name
                }
                className="category-chip"
                key={category.name}
                onClick={() =>
                  pickFilter({ kind: "category", name: category.name })
                }
                type="button"
              >
                {category.name}
                <span className="category-chip-count">
                  {category.services.length}
                </span>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {services.length === 0 ? (
        <p className="empty-state" role="status">
          {t("booking.noServices")}
        </p>
      ) : null}

      {view.kind === "all" && services.length > 0 ? (
        <div className="service-categories">
          {view.categories.map((category) => (
            <section
              aria-label={category.name}
              className="service-category"
              key={category.name}
            >
              {view.categories.length > 1 ? <h3>{category.name}</h3> : null}
              <div className="service-list">{category.services.map(row)}</div>
            </section>
          ))}
        </div>
      ) : null}

      {view.kind === "search" ? (
        view.services.length === 0 ? (
          <p className="empty-state" role="status">
            {t("booking.noMatchingServices")}
          </p>
        ) : (
          <section className="service-category">
            <h3 aria-live="polite" className="catalogue-caption">
              {t("booking.searchResults").replace(
                "{count}",
                String(view.services.length),
              )}
            </h3>
            <div className="service-list">{view.services.map(row)}</div>
          </section>
        )
      ) : null}

      {view.kind === "recommended" ? (
        <>
          <section className="service-category">
            <h3>{t("booking.recommended")}</h3>
            <div className="service-cards">
              {view.recommended.map((service) => (
                <ServiceRow
                  compact
                  key={service.id}
                  locale={locale}
                  onToggle={onToggleService}
                  selected={selectedServiceIds.includes(service.id)}
                  service={service}
                />
              ))}
            </div>
          </section>
          <section className="service-category">
            <h3>{t("booking.allCategories")}</h3>
            <div className="category-rows">
              {view.categories.map((category) => (
                <button
                  className="category-row"
                  key={category.name}
                  onClick={() =>
                    pickFilter({ kind: "category", name: category.name })
                  }
                  type="button"
                >
                  <span className="category-row-copy">
                    <strong>{category.name}</strong>
                    <small>
                      {t("booking.priceFrom").replace(
                        "{price}",
                        formatCurrency(
                          category.minPrice,
                          locale,
                          category.currency,
                        ),
                      )}
                    </small>
                  </span>
                  <span className="category-row-count">
                    {category.services.length}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </>
      ) : null}

      {view.kind === "category" ? (
        <section aria-label={view.category.name} className="service-category">
          <h3>{view.category.name}</h3>
          <div className="service-list">{view.category.services.map(row)}</div>
        </section>
      ) : null}
    </div>
  );
}

function ServiceRow({
  compact = false,
  locale,
  onToggle,
  selected,
  service,
}: {
  readonly compact?: boolean;
  readonly locale: SupportedLocale;
  readonly onToggle: (serviceId: string) => void;
  readonly selected: boolean;
  readonly service: PublicBookingService;
}) {
  const content = getLocalizedServiceContent(service, locale);
  return (
    <button
      aria-pressed={selected}
      className={[
        "service-option",
        compact ? "service-card" : null,
        selected ? "selected" : null,
      ]
        .filter(Boolean)
        .join(" ")}
      onClick={() => onToggle(service.id)}
      type="button"
    >
      <span className="service-copy">
        <strong>{content.name}</strong>
        <small className="service-meta">
          {service.durationMinutes > 0 ? (
            <>
              {formatDuration(service.durationMinutes, locale)}
              <span aria-hidden="true"> · </span>
            </>
          ) : null}
          {formatCurrency(service.priceAmount, locale, service.currency)}
        </small>
        {content.description && !compact ? (
          <small className="service-description">{content.description}</small>
        ) : null}
      </span>
      <span aria-hidden="true" className="service-selection-mark" />
    </button>
  );
}
