export type PushLocale = "en" | "cz" | "sk" | "ru" | "uk";
export type PushEvent =
  | "new_request"
  | "new_confirmed_booking"
  | "customer_cancelled"
  | "customer_confirmed"
  | "morning_summary"
  | "close_day";

export type PushContentInput = {
  readonly confirmedCount?: number;
  readonly customerName: string | null;
  readonly event: PushEvent;
  readonly firstStartsAt?: string | null;
  readonly locale: PushLocale;
  readonly pendingCount?: number;
  readonly serviceName: string | null;
  readonly startsAt: string;
  readonly timezone: string;
  readonly unclosedCount?: number;
};

export type PushContent = { readonly body: string; readonly title: string };

export const pushLocales: readonly PushLocale[] = [
  "en",
  "cz",
  "sk",
  "ru",
  "uk",
];
export const pushEvents: readonly PushEvent[] = [
  "new_request",
  "new_confirmed_booking",
  "customer_cancelled",
  "customer_confirmed",
  "morning_summary",
  "close_day",
];

const titles: Record<PushLocale, Record<PushEvent, string>> = {
  en: {
    new_request: "New booking request",
    new_confirmed_booking: "New confirmed booking",
    customer_cancelled: "Client cancelled a booking",
    customer_confirmed: "Client confirmed a booking",
    morning_summary: "Morning summary",
    close_day: "Close the day",
  },
  cz: {
    new_request: "Nová žádost o rezervaci",
    new_confirmed_booking: "Nová potvrzená rezervace",
    customer_cancelled: "Klient zrušil rezervaci",
    customer_confirmed: "Klient potvrdil rezervaci",
    morning_summary: "Ranní přehled",
    close_day: "Uzavřete den",
  },
  sk: {
    new_request: "Nová žiadosť o rezerváciu",
    new_confirmed_booking: "Nová potvrdená rezervácia",
    customer_cancelled: "Klient zrušil rezerváciu",
    customer_confirmed: "Klient potvrdil rezerváciu",
    morning_summary: "Ranný prehľad",
    close_day: "Uzavrite deň",
  },
  ru: {
    new_request: "Новая заявка",
    new_confirmed_booking: "Новая подтверждённая запись",
    customer_cancelled: "Клиент отменил запись",
    customer_confirmed: "Клиент подтвердил запись",
    morning_summary: "Утренняя сводка",
    close_day: "Закройте день",
  },
  uk: {
    new_request: "Нова заявка",
    new_confirmed_booking: "Новий підтверджений запис",
    customer_cancelled: "Клієнт скасував запис",
    customer_confirmed: "Клієнт підтвердив запис",
    morning_summary: "Ранкове зведення",
    close_day: "Закрийте день",
  },
};

// Sunday first, matching Date.getUTCDay().
const weekdays: Record<PushLocale, readonly string[]> = {
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  cz: ["ne", "po", "út", "st", "čt", "pá", "so"],
  sk: ["ne", "po", "ut", "st", "št", "pi", "so"],
  ru: ["вс", "пн", "вт", "ср", "чт", "пт", "сб"],
  uk: ["нд", "пн", "вт", "ср", "чт", "пт", "сб"],
};

const englishWeekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const maxPartLength = 40;

function zonedParts(startsAt: Date, timezone: string) {
  const build = (timeZone: string) =>
    new Intl.DateTimeFormat("en-US", {
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
      minute: "2-digit",
      month: "2-digit",
      timeZone,
      weekday: "short",
    }).formatToParts(startsAt);
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = build(timezone);
  } catch {
    parts = build("UTC");
  }
  const value = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return {
    day: Number(value("day")),
    hour: value("hour").padStart(2, "0"),
    minute: value("minute").padStart(2, "0"),
    month: Number(value("month")),
    weekday: englishWeekdays.indexOf(value("weekday")),
  };
}

/** Compact local time in the workspace timezone, for example "pt 12.12, 14:00". */
export function formatPushTime(
  startsAt: string,
  timezone: string,
  locale: PushLocale,
): string {
  const date = new Date(startsAt);
  if (Number.isNaN(date.getTime())) return "";
  const parts = zonedParts(date, timezone);
  const weekday = weekdays[locale][parts.weekday] ?? "";
  return `${weekday} ${parts.day}.${parts.month}, ${parts.hour}:${parts.minute}`.trim();
}

type PluralForms = readonly [one: string, few: string, many: string];

const appointmentForms: Record<PushLocale, PluralForms> = {
  en: ["appointment", "appointments", "appointments"],
  cz: ["rezervace", "rezervace", "rezervací"],
  sk: ["rezervácia", "rezervácie", "rezervácií"],
  ru: ["запись", "записи", "записей"],
  uk: ["запис", "записи", "записів"],
};
const visitForms: Record<PushLocale, PluralForms> = {
  en: ["visit", "visits", "visits"],
  cz: ["návštěva", "návštěvy", "návštěv"],
  sk: ["návšteva", "návštevy", "návštev"],
  ru: ["визит", "визита", "визитов"],
  uk: ["візит", "візити", "візитів"],
};
const today: Record<PushLocale, string> = {
  en: "Today",
  cz: "Dnes",
  sk: "Dnes",
  ru: "Сегодня",
  uk: "Сьогодні",
};
const noAppointmentsToday: Record<PushLocale, string> = {
  en: "No appointments today",
  cz: "Dnes žádné rezervace",
  sk: "Dnes žiadne rezervácie",
  ru: "Сегодня нет записей",
  uk: "Сьогодні немає записів",
};
const firstAt: Record<PushLocale, string> = {
  en: "first at",
  cz: "první v",
  sk: "prvá o",
  ru: "первая в",
  uk: "перший о",
};
const requestsWaiting: Record<PushLocale, string> = {
  en: "requests waiting",
  cz: "čeká žádostí",
  sk: "čaká žiadostí",
  ru: "заявок ждут",
  uk: "заявок чекають",
};
const withoutMark: Record<PushLocale, string> = {
  en: "without a status",
  cz: "bez označení",
  sk: "bez označenia",
  ru: "без отметки",
  uk: "без позначки",
};

function plural(count: number, locale: PushLocale, forms: PluralForms) {
  if (locale === "en") return count === 1 ? forms[0] : forms[2];
  const tens = count % 100;
  const ones = count % 10;
  if (locale === "cz" || locale === "sk") {
    if (count === 1) return forms[0];
    return count >= 2 && count <= 4 ? forms[1] : forms[2];
  }
  if (ones === 1 && tens !== 11) return forms[0];
  if (ones >= 2 && ones <= 4 && (tens < 12 || tens > 14)) return forms[1];
  return forms[2];
}

/** Local clock time without a leading zero, for example "9:00". */
function formatClock(startsAt: string, timezone: string): string {
  const time = formatPushTime(startsAt, timezone, "en");
  const clock = time.slice(time.lastIndexOf(" ") + 1);
  return clock.replace(/^0/, "");
}

function morningBody(input: PushContentInput): string {
  const { locale } = input;
  const confirmed = Math.max(0, Math.floor(input.confirmedCount ?? 0));
  const pending = Math.max(0, Math.floor(input.pendingCount ?? 0));
  const parts: string[] = [];
  if (confirmed > 0) {
    parts.push(
      `${today[locale]} ${confirmed} ${plural(confirmed, locale, appointmentForms[locale])}`,
    );
    const first = input.firstStartsAt
      ? formatClock(input.firstStartsAt, input.timezone)
      : "";
    if (first) parts.push(`${firstAt[locale]} ${first}`);
  } else {
    parts.push(noAppointmentsToday[locale]);
  }
  if (pending > 0) parts.push(`${requestsWaiting[locale]}: ${pending}`);
  return parts.join(" · ");
}

function closeDayBody(input: PushContentInput): string {
  const count = Math.max(0, Math.floor(input.unclosedCount ?? 0));
  return `${count} ${plural(count, input.locale, visitForms[input.locale])} ${withoutMark[input.locale]}`;
}

function clean(value: string | null): string {
  const text = (value ?? "").replace(/\s+/g, " ").trim();
  return text.length > maxPartLength
    ? `${text.slice(0, maxPartLength - 1)}…`
    : text;
}

/** Day pushes never contain client names: they show on the lock screen. */
export function createPushContent(input: PushContentInput): PushContent {
  if (input.event === "morning_summary") {
    return {
      body: morningBody(input),
      title: titles[input.locale][input.event],
    };
  }
  if (input.event === "close_day") {
    return {
      body: closeDayBody(input),
      title: titles[input.locale][input.event],
    };
  }
  const body = [
    clean(input.customerName),
    clean(input.serviceName),
    formatPushTime(input.startsAt, input.timezone, input.locale),
  ]
    .filter(Boolean)
    .join(" · ");
  return { body, title: titles[input.locale][input.event] };
}
