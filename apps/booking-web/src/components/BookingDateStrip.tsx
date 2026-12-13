import { formatDate, type SupportedLocale } from "@schedule-app/i18n";
import { useEffect, useRef } from "react";
import { getUpcomingDates, parseDateInput } from "../utils/dates";

const VISIBLE_DAYS = 21;

type BookingDateStripProps = {
  /** Free start times per date; days without free time are marked. */
  readonly availability?: ReadonlyMap<string, number>;
  readonly fullDayLabel: string;
  readonly locale: SupportedLocale;
  readonly onSelect: (date: string) => void;
  readonly selectedDate: string;
  /** The salon's zone: the strip starts at the salon's today. */
  readonly timeZone?: string;
};

/** Three weeks of tappable days; dates further out stay on the native input. */
export function BookingDateStrip({
  availability,
  fullDayLabel,
  locale,
  onSelect,
  selectedDate,
  timeZone,
}: BookingDateStripProps) {
  const stripRef = useRef<HTMLDivElement>(null);
  // Keep the selected day in view horizontally without scrolling the page.
  useEffect(() => {
    const strip = stripRef.current;
    const chip = strip?.querySelector<HTMLElement>(
      `[data-date="${selectedDate}"]`,
    );
    if (!strip || !chip) return;
    const left = chip.offsetLeft - strip.offsetLeft;
    if (
      left < strip.scrollLeft ||
      left + chip.offsetWidth > strip.scrollLeft + strip.clientWidth
    ) {
      strip.scrollTo({ left: Math.max(0, left - 8) });
    }
  }, [selectedDate]);
  return (
    <div className="date-strip" ref={stripRef}>
      {getUpcomingDates(VISIBLE_DAYS, new Date(), timeZone).map((date) => {
        const day = parseDateInput(date);
        const selected = date === selectedDate;
        const freeCount = availability?.get(date);
        const full = freeCount === 0;
        const label = formatDate(day, locale, {
          day: "numeric",
          month: "long",
          weekday: "long",
        });
        return (
          <button
            aria-label={full ? `${label}, ${fullDayLabel}` : label}
            aria-pressed={selected}
            className={[
              "date-chip",
              selected ? "selected" : null,
              full ? "full" : null,
              freeCount ? "free" : null,
            ]
              .filter(Boolean)
              .join(" ")}
            data-date={date}
            key={date}
            onClick={() => onSelect(date)}
            type="button"
          >
            <span className="date-chip-weekday">
              {formatDate(day, locale, { weekday: "short" })}
            </span>
            <span className="date-chip-day">{day.getDate()}</span>
            <span aria-hidden="true" className="date-chip-dot" />
          </button>
        );
      })}
    </div>
  );
}
