export type PushLocale = "en" | "cz" | "sk" | "ru" | "uk";
export type PushEvent =
  | "new_request"
  | "new_confirmed_booking"
  | "customer_cancelled"
  | "customer_confirmed";

export type PushContentInput = {
  readonly customerName: string | null;
  readonly event: PushEvent;
  readonly locale: PushLocale;
  readonly serviceName: string | null;
  readonly startsAt: string;
  readonly timezone: string;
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
];

const titles: Record<PushLocale, Record<PushEvent, string>> = {
  en: {
    new_request: "New booking request",
    new_confirmed_booking: "New confirmed booking",
    customer_cancelled: "Client cancelled a booking",
    customer_confirmed: "Client confirmed a booking",
  },
  cz: {
    new_request: "Nová žádost o rezervaci",
    new_confirmed_booking: "Nová potvrzená rezervace",
    customer_cancelled: "Klient zrušil rezervaci",
    customer_confirmed: "Klient potvrdil rezervaci",
  },
  sk: {
    new_request: "Nová žiadosť o rezerváciu",
    new_confirmed_booking: "Nová potvrdená rezervácia",
    customer_cancelled: "Klient zrušil rezerváciu",
    customer_confirmed: "Klient potvrdil rezerváciu",
  },
  ru: {
    new_request: "Новая заявка",
    new_confirmed_booking: "Новая подтверждённая запись",
    customer_cancelled: "Клиент отменил запись",
    customer_confirmed: "Клиент подтвердил запись",
  },
  uk: {
    new_request: "Нова заявка",
    new_confirmed_booking: "Новий підтверджений запис",
    customer_cancelled: "Клієнт скасував запис",
    customer_confirmed: "Клієнт підтвердив запис",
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

function clean(value: string | null): string {
  const text = (value ?? "").replace(/\s+/g, " ").trim();
  return text.length > maxPartLength
    ? `${text.slice(0, maxPartLength - 1)}…`
    : text;
}

export function createPushContent(input: PushContentInput): PushContent {
  const body = [
    clean(input.customerName),
    clean(input.serviceName),
    formatPushTime(input.startsAt, input.timezone, input.locale),
  ]
    .filter(Boolean)
    .join(" · ");
  return { body, title: titles[input.locale][input.event] };
}
