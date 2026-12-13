function formatDateInput(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return [year, month, day].join("-");
}

function moveToWeekday(date: Date) {
  while (date.getDay() === 0 || date.getDay() === 6) {
    date.setDate(date.getDate() + 1);
  }
  return date;
}

export function parseDateInput(value: string) {
  return new Date(`${value}T12:00:00`);
}

/**
 * Today's calendar date in `timeZone` (the salon's), as a date-input string.
 * Falls back to the device's date when the zone is missing or unknown.
 */
export function getTodayInTimeZone(timeZone?: string, now = new Date()) {
  if (timeZone) {
    try {
      return new Intl.DateTimeFormat("en-CA", {
        day: "2-digit",
        month: "2-digit",
        timeZone,
        year: "numeric",
      }).format(now);
    } catch {
      // Unknown zone: use the device's date below.
    }
  }
  return formatDateInput(now);
}

/** Hour of day (0–23) of `value` in `timeZone`, or on the device. */
export function getHourInTimeZone(value: Date, timeZone?: string) {
  if (timeZone) {
    try {
      const hour = new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        hourCycle: "h23",
        timeZone,
      }).format(value);
      return Number.parseInt(hour, 10);
    } catch {
      // Unknown zone: use the device's hour below.
    }
  }
  return value.getHours();
}

/**
 * True when the device shows a different wall-clock time than the salon at
 * `at`, so the page should say which zone its times are in.
 */
export function isDifferentTimeZone(timeZone: string, at = new Date()) {
  try {
    const options: Intl.DateTimeFormatOptions = {
      day: "numeric",
      hour: "numeric",
      hourCycle: "h23",
      minute: "numeric",
    };
    const salon = new Intl.DateTimeFormat("en-GB", {
      ...options,
      timeZone,
    }).format(at);
    const device = new Intl.DateTimeFormat("en-GB", options).format(at);
    return salon !== device;
  } catch {
    return false;
  }
}

export function getNextBookableDate(from = new Date(), timeZone?: string) {
  const nextDate = parseDateInput(getTodayInTimeZone(timeZone, from));
  nextDate.setDate(nextDate.getDate() + 1);
  return formatDateInput(moveToWeekday(nextDate));
}

export function getFollowingBookableDate(value: string) {
  const date = parseDateInput(value);
  if (Number.isNaN(date.getTime())) {
    return getNextBookableDate();
  }

  date.setDate(date.getDate() + 1);
  return formatDateInput(moveToWeekday(date));
}

/** The next `count` calendar days from today in `timeZone`, as date-input strings. */
export function getUpcomingDates(
  count: number,
  from = new Date(),
  timeZone?: string,
): string[] {
  const today = getTodayInTimeZone(timeZone, from);
  return Array.from({ length: count }, (_, index) => {
    const date = parseDateInput(today);
    date.setDate(date.getDate() + index);
    return formatDateInput(date);
  });
}

/** "Central European Time" for Europe/Prague in English; the id as fallback. */
export function getTimeZoneName(timeZone: string, intlLocale: string) {
  try {
    const name = new Intl.DateTimeFormat(intlLocale, {
      timeZone,
      timeZoneName: "longGeneric",
    })
      .formatToParts(new Date())
      .find((part) => part.type === "timeZoneName")?.value;
    if (name) return name;
  } catch {
    // Fall back to the zone id below.
  }
  return timeZone.replace(/_/g, " ");
}
