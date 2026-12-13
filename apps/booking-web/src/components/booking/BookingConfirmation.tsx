import type {
  PublicBookingContext,
  PublicBookingResult,
} from "@schedule-app/api";
import {
  formatCurrency,
  formatDate,
  formatDuration,
  formatTime,
  getIntlLocale,
  type MessageKey,
  type SupportedLocale,
} from "@schedule-app/i18n";
import { getBookingConfirmationCopy } from "../../utils/bookingConfirmation";
import { buildCalendarFile, buildMapsUrl } from "../../utils/calendarFile";
import { getTimeZoneName } from "../../utils/dates";

type BookingConfirmationProps = {
  readonly confirmation: PublicBookingResult;
  readonly currency: string;
  readonly emailsEnabled: boolean;
  readonly locale: SupportedLocale;
  readonly onBookAnother: () => void;
  /** True when the device is in another zone than the salon. */
  readonly showTimeZone: boolean;
  readonly t: (key: MessageKey) => string;
  readonly workspace: PublicBookingContext["workspace"];
};

/** Success screen: what was booked, where, what happens next. */
export function BookingConfirmation({
  confirmation,
  currency,
  emailsEnabled,
  locale,
  onBookAnother,
  showTimeZone,
  t,
  workspace,
}: BookingConfirmationProps) {
  const copy = getBookingConfirmationCopy(confirmation.status);
  const isConfirmed = confirmation.status === "confirmed";
  const notice =
    isConfirmed && !emailsEnabled
      ? t("booking.autoConfirmedNoticeNoEmail")
      : !isConfirmed && !emailsEnabled
        ? t("booking.descriptionNoEmail")
        : t(copy.noticeKey);
  const startsAt = new Date(confirmation.startsAt);
  const timeZone = workspace.timezone;
  const serviceNames =
    confirmation.serviceItems?.map((item) => item.serviceName) ??
    confirmation.serviceName.split(" + ");
  const itemCurrency = confirmation.serviceItems?.[0]?.currency ?? currency;

  function downloadCalendarFile() {
    const file = buildCalendarFile({
      id: confirmation.id,
      startsAt: confirmation.startsAt,
      endsAt: confirmation.endsAt,
      title: `${serviceNames.join(" + ")} · ${workspace.name}`,
      location: workspace.address,
      description: isConfirmed ? null : t("booking.nextPending"),
    });
    const url = URL.createObjectURL(
      new Blob([file], { type: "text/calendar;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "chvilio-booking.ics";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section className="booking-panel confirmation-panel">
      <span className="success-mark" aria-hidden="true">
        ✓
      </span>
      <h1>{t(copy.headingKey)}</h1>
      <p className="muted-copy">{notice}</p>

      <div className="booking-recap confirmation-recap">
        <div className="booking-recap-when">
          <strong>
            {formatDate(startsAt, locale, {
              weekday: "long",
              day: "numeric",
              month: "long",
              timeZone,
            })}{" "}
            ·{" "}
            {formatTime(startsAt, locale, {
              hour: "numeric",
              minute: "2-digit",
              timeZone,
            })}
          </strong>
          {showTimeZone ? (
            <small>{getTimeZoneName(timeZone, getIntlLocale(locale))}</small>
          ) : null}
        </div>
        <dl>
          <div>
            <dt>{workspace.name}</dt>
            <dd>{serviceNames.join(", ")}</dd>
          </div>
          {confirmation.durationMinutes !== undefined ||
          confirmation.priceAmount !== undefined ? (
            <div>
              <dt>
                {confirmation.durationMinutes !== undefined
                  ? formatDuration(confirmation.durationMinutes, locale)
                  : t("booking.totalPrice")}
              </dt>
              <dd>
                {confirmation.priceAmount !== undefined
                  ? formatCurrency(
                      confirmation.priceAmount,
                      locale,
                      itemCurrency,
                    )
                  : null}
              </dd>
            </div>
          ) : null}
          {workspace.address ? (
            <div>
              <dt>{t("booking.where")}</dt>
              <dd>
                {workspace.address}
                <br />
                <a
                  className="link-button"
                  href={buildMapsUrl(workspace.address)}
                  rel="noreferrer"
                  target="_blank"
                >
                  {t("booking.openMap")}
                </a>
              </dd>
            </div>
          ) : null}
        </dl>
      </div>

      <div className="confirmation-next">
        <h2>{t("booking.whatNext")}</h2>
        <ul>
          <li>
            {t(isConfirmed ? "booking.nextConfirmed" : "booking.nextPending")}
          </li>
          <li>{t("booking.nextChange")}</li>
        </ul>
        {workspace.cancellationPolicy ? (
          <p className="muted-copy">
            <strong>{t("booking.cancellationPolicy")}:</strong>{" "}
            {workspace.cancellationPolicy}
          </p>
        ) : null}
      </div>

      <div className="confirmation-actions">
        <button
          className="primary-button"
          onClick={downloadCalendarFile}
          type="button"
        >
          {t("booking.addToCalendar")}
        </button>
        <button
          className="secondary-button neutral-button confirmation-close-button"
          onClick={onBookAnother}
          type="button"
        >
          {t("booking.bookAnother")}
        </button>
      </div>
    </section>
  );
}
