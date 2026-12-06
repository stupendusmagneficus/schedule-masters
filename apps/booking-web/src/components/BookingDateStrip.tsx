import { formatDate, type SupportedLocale } from "@schedule-app/i18n";
import { getUpcomingDates, parseDateInput } from "../utils/dates";

const VISIBLE_DAYS = 14;

type BookingDateStripProps = {
  readonly locale: SupportedLocale;
  readonly onSelect: (date: string) => void;
  readonly selectedDate: string;
};

/** Two weeks of tappable days; dates further out stay on the native input below. */
export function BookingDateStrip({
  locale,
  onSelect,
  selectedDate,
}: BookingDateStripProps) {
  return (
    <div className="date-strip">
      {getUpcomingDates(VISIBLE_DAYS).map((date) => {
        const day = parseDateInput(date);
        const selected = date === selectedDate;
        return (
          <button
            aria-label={formatDate(day, locale, {
              day: "numeric",
              month: "long",
              weekday: "long",
            })}
            aria-pressed={selected}
            className={selected ? "date-chip selected" : "date-chip"}
            key={date}
            onClick={() => onSelect(date)}
            type="button"
          >
            <span className="date-chip-weekday">
              {formatDate(day, locale, { weekday: "short" })}
            </span>
            <span className="date-chip-day">{day.getDate()}</span>
            <span className="date-chip-month">
              {formatDate(day, locale, { month: "short" })}
            </span>
          </button>
        );
      })}
    </div>
  );
}
