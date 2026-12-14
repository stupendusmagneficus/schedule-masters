export type PushLocale = "en" | "cz" | "sk" | "ru" | "uk";
export type PushEvent =
  | "new_request"
  | "new_confirmed_booking"
  | "customer_cancelled"
  | "customer_confirmed"
  | "morning_summary"
  | "close_day"
  | "unclosed_reminder";

export type PushContentInput = {
  readonly confirmedCount?: number;
  readonly customerName: string | null;
  readonly event: PushEvent;
  readonly firstStartsAt?: string | null;
  readonly locale: PushLocale;
  /** Oldest local date (YYYY-MM-DD) with an unclosed visit. */
  readonly oldestDate?: string | null;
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
  "unclosed_reminder",
];

const titles: Record<PushLocale, Record<PushEvent, string>> = {
  en: {
    new_request: "New booking request",
    new_confirmed_booking: "New confirmed booking",
    customer_cancelled: "Client cancelled a booking",
    customer_confirmed: "Client confirmed a booking",
    morning_summary: "Morning summary",
    close_day: "Close the day",
    unclosed_reminder: "Unclosed visits",
  },
  cz: {
    new_request: "Nová žádost o rezervaci",
    new_confirmed_booking: "Nová potvrzená rezervace",
    customer_cancelled: "Klient zrušil rezervaci",
    customer_confirmed: "Klient potvrdil rezervaci",
    morning_summary: "Ranní přehled",
    close_day: "Uzavřete den",
    unclosed_reminder: "Neuzavřené návštěvy",
  },
  sk: {
    new_request: "Nová žiadosť o rezerváciu",
    new_confirmed_booking: "Nová potvrdená rezervácia",
    customer_cancelled: "Klient zrušil rezerváciu",
    customer_confirmed: "Klient potvrdil rezerváciu",
    morning_summary: "Ranný prehľad",
    close_day: "Uzavrite deň",
    unclosed_reminder: "Neuzavreté návštevy",
  },
  ru: {
    new_request: "Новая заявка",
    new_confirmed_booking: "Новая подтверждённая запись",
    customer_cancelled: "Клиент отменил запись",
    customer_confirmed: "Клиент подтвердил запись",
    morning_summary: "Утренняя сводка",
    close_day: "Закройте день",
    unclosed_reminder: "Незакрытые визиты",
  },
  uk: {
    new_request: "Нова заявка",
    new_confirmed_booking: "Новий підтверджений запис",
    customer_cancelled: "Клієнт скасував запис",
    customer_confirmed: "Клієнт підтвердив запис",
    morning_summary: "Ранкове зведення",
    close_day: "Закрийте день",
    unclosed_reminder: "Незакриті візити",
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
const requestsWaiting: Record<PushLocale, PluralForms> = {
  en: [
    "request awaits a reply",
    "requests await a reply",
    "requests await a reply",
  ],
  cz: [
    "žádost čeká na odpověď",
    "žádosti čekají na odpověď",
    "žádostí čeká na odpověď",
  ],
  sk: [
    "žiadosť čaká na odpoveď",
    "žiadosti čakajú na odpoveď",
    "žiadostí čaká na odpoveď",
  ],
  ru: ["заявка ждёт ответа", "заявки ждут ответа", "заявок ждут ответа"],
  uk: [
    "заявка чекає відповіді",
    "заявки чекають відповіді",
    "заявок чекають відповіді",
  ],
};
const more: Record<PushLocale, string> = {
  en: "plus",
  cz: "ještě",
  sk: "ešte",
  ru: "ещё",
  uk: "ще",
};
// "{n}" is replaced with the count.
const markHowVisitsWent: Record<PushLocale, PluralForms> = {
  en: [
    "Mark how {n} visit went",
    "Mark how {n} visits went",
    "Mark how {n} visits went",
  ],
  cz: [
    "Označte, jak proběhla {n} návštěva",
    "Označte, jak proběhly {n} návštěvy",
    "Označte, jak proběhlo {n} návštěv",
  ],
  sk: [
    "Označte, ako prebehla {n} návšteva",
    "Označte, ako prebehli {n} návštevy",
    "Označte, ako prebehlo {n} návštev",
  ],
  ru: [
    "Отметьте, как прошёл {n} визит",
    "Отметьте, как прошли {n} визита",
    "Отметьте, как прошли {n} визитов",
  ],
  uk: [
    "Позначте, як пройшов {n} візит",
    "Позначте, як пройшли {n} візити",
    "Позначте, як пройшли {n} візитів",
  ],
};
const withoutOutcome: Record<PushLocale, string> = {
  en: "without an outcome",
  cz: "bez výsledku",
  sk: "bez výsledku",
  ru: "без итога",
  uk: "без підсумку",
};
const earliest: Record<PushLocale, string> = {
  en: "earliest",
  cz: "nejstarší",
  sk: "najstaršia",
  ru: "самый ранний",
  uk: "найраніший",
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
  if (pending > 0) {
    const waiting = `${pending} ${plural(pending, locale, requestsWaiting[locale])}`;
    parts.push(confirmed > 0 ? `${more[locale]} ${waiting}` : waiting);
  }
  return parts.join(" · ");
}

function closeDayBody(input: PushContentInput): string {
  const count = Math.max(0, Math.floor(input.unclosedCount ?? 0));
  return plural(count, input.locale, markHowVisitsWent[input.locale]).replace(
    "{n}",
    String(count),
  );
}

/** "2026-12-11" -> "пт 11.12" (weekday in the locale); anything else -> "". */
function formatLocalDate(
  value: string | null | undefined,
  locale: PushLocale,
): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value ?? "");
  if (!match) return "";
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  if (Number.isNaN(date.getTime())) return "";
  const weekday = weekdays[locale][date.getUTCDay()] ?? "";
  return `${weekday} ${Number(match[3])}.${Number(match[2])}`.trim();
}

function unclosedReminderBody(input: PushContentInput): string {
  const { locale } = input;
  const count = Math.max(0, Math.floor(input.unclosedCount ?? 0));
  const head = `${count} ${plural(count, locale, visitForms[locale])} ${withoutOutcome[locale]}`;
  const oldest = formatLocalDate(input.oldestDate, locale);
  return oldest ? `${head}, ${earliest[locale]} ${oldest}` : head;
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
  if (input.event === "unclosed_reminder") {
    return {
      body: unclosedReminderBody(input),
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
