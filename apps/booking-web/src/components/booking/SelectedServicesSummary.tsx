import type { PublicBookingService } from "@schedule-app/api";
import {
  formatCurrency,
  formatDuration,
  type MessageKey,
  type SupportedLocale,
} from "@schedule-app/i18n";
import {
  getLocalizedServiceContent,
  getServiceSelectionSummary,
} from "../../utils/serviceSelection";

/** Selected services with remove buttons and totals, opened from the bar. */
export function SelectedServicesSummary({
  currency,
  locale,
  onRemove,
  services,
  t,
}: {
  readonly currency: string;
  readonly locale: SupportedLocale;
  readonly onRemove: (serviceId: string) => void;
  readonly services: readonly PublicBookingService[];
  readonly t: (key: MessageKey) => string;
}) {
  const summary = getServiceSelectionSummary(services);
  return (
    <section
      aria-label={t("booking.selectedServices")}
      className="selected-services-summary"
      id="booking-selected-services"
    >
      <h3>{t("booking.selectedServices")}</h3>
      <ol>
        {services.map((service) => {
          const name = getLocalizedServiceContent(service, locale).name;
          return (
            <li key={service.id}>
              <span className="selected-service-copy">
                <strong>{name}</strong>
                <small>
                  {service.durationMinutes > 0 ? (
                    <>
                      {formatDuration(service.durationMinutes, locale)}
                      <span aria-hidden="true"> · </span>
                    </>
                  ) : null}
                  {formatCurrency(
                    service.priceAmount,
                    locale,
                    service.currency,
                  )}
                </small>
              </span>
              <button
                aria-label={t("booking.removeService").replace("{name}", name)}
                className="remove-service-button"
                onClick={() => onRemove(service.id)}
                type="button"
              >
                {t("booking.remove")}
              </button>
            </li>
          );
        })}
      </ol>
      <dl>
        <div>
          <dt>{t("booking.totalDuration")}</dt>
          <dd>{formatDuration(summary.durationMinutes, locale)}</dd>
        </div>
        <div>
          <dt>{t("booking.totalPrice")}</dt>
          <dd>{formatCurrency(summary.priceAmount, locale, currency)}</dd>
        </div>
      </dl>
    </section>
  );
}
