export type DayAvailability = {
  /** Date-input string, YYYY-MM-DD. */
  readonly date: string;
  readonly slotCount: number;
  readonly firstStartsAt: string | null;
};

/** Days window the booking page asks about: today plus three weeks. */
export const AVAILABILITY_WINDOW_DAYS = 21;

/** Parses `get_public_available_days` rows; invalid rows are skipped. */
export function parseAvailableDays(value: unknown): DayAvailability[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const { day, first_starts_at, slot_count } = row as Record<string, unknown>;
    if (typeof day !== "string" || typeof slot_count !== "number") return [];
    return [
      {
        date: day.slice(0, 10),
        slotCount: slot_count,
        firstStartsAt:
          typeof first_starts_at === "string" ? first_starts_at : null,
      },
    ];
  });
}

/** The first day on or after `fromDate` that has a free time. */
export function findFirstAvailableDay(
  days: readonly DayAvailability[],
  fromDate?: string,
): DayAvailability | null {
  return (
    days.find(
      (day) =>
        day.slotCount > 0 &&
        day.firstStartsAt !== null &&
        (!fromDate || day.date >= fromDate),
    ) ?? null
  );
}

/** The next day after `date` that has a free time, if the window knows one. */
export function findNextAvailableDay(
  days: readonly DayAvailability[],
  date: string,
): DayAvailability | null {
  return days.find((day) => day.date > date && day.slotCount > 0) ?? null;
}
