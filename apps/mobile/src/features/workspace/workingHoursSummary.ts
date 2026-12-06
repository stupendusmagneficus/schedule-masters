import { formatDate, type SupportedLocale } from "@schedule-app/i18n";
import type { WorkspaceAvailabilityRule } from "../../types";

/** "Po–Pá 09:00–18:00, So 10:00–14:00": consecutive ISO days with identical hours are grouped. */
export function summarizeWorkingHours(
  rules: readonly WorkspaceAvailabilityRule[],
  locale: SupportedLocale,
): string | null {
  const hoursByDay = new Map<number, string[]>();
  for (const rule of [...rules].sort((a, b) =>
    a.startLocalTime.localeCompare(b.startLocalTime),
  )) {
    const range = `${rule.startLocalTime.slice(0, 5)}–${rule.endLocalTime.slice(0, 5)}`;
    hoursByDay.set(rule.dayOfWeek, [
      ...(hoursByDay.get(rule.dayOfWeek) ?? []),
      range,
    ]);
  }
  const days = [...hoursByDay.keys()].sort((a, b) => a - b);
  if (days.length === 0) return null;

  const groups: { first: number; last: number; hours: string }[] = [];
  for (const day of days) {
    const hours = (hoursByDay.get(day) ?? []).join(", ");
    const previous = groups.at(-1);
    if (previous && previous.last === day - 1 && previous.hours === hours) {
      groups[groups.length - 1] = { ...previous, last: day };
    } else {
      groups.push({ first: day, last: day, hours });
    }
  }
  return groups
    .map(({ first, last, hours }) =>
      first === last
        ? `${weekdayLabel(first, locale)} ${hours}`
        : `${weekdayLabel(first, locale)}–${weekdayLabel(last, locale)} ${hours}`,
    )
    .join(" · ");
}

function weekdayLabel(isoDay: number, locale: SupportedLocale): string {
  // 2024-01-01 is a Monday, so ISO day N falls on January N.
  return formatDate(new Date(Date.UTC(2024, 0, isoDay, 12)), locale, {
    timeZone: "UTC",
    weekday: "short",
  });
}
