import type { LinePrice } from "./linePrice";
import { getVisitDuration } from "./visitDurations";

/**
 * One service of a booking. The same service can appear more than once and
 * each copy has its own price and duration, so a line is addressed by its
 * key, never by the service.
 */
export type BookingLine = {
  /** Minutes in this booking; null means the catalog duration. */
  readonly durationMinutes: number | null;
  /** Identity of the line on this device; not stored. */
  readonly key: string;
  /** This booking's price; null means the catalog price. */
  readonly price: LinePrice | null;
  readonly serviceId: string;
};

type PricedService = { readonly id: string; readonly price_amount: number };

/** What a booking takes from the catalog unless a line says otherwise. */
export type BookableService = PricedService & {
  readonly duration_minutes: number;
};

export type ResolvedBookingLine<S extends BookableService> = {
  readonly durationMinutes: number;
  readonly line: BookingLine;
  readonly price: LinePrice;
  readonly service: S;
};

let lastKey = 0;

export function createBookingLine(
  serviceId: string,
  price: LinePrice | null = null,
  durationMinutes: number | null = null,
): BookingLine {
  lastKey += 1;
  return { durationMinutes, key: `line-${lastKey}`, price, serviceId };
}

/** Lines with their service, price and duration; a service that is gone is left out. */
export function resolveBookingLines<S extends BookableService>(
  lines: readonly BookingLine[],
  services: readonly S[],
): ResolvedBookingLine<S>[] {
  return lines.flatMap((line) => {
    const service = services.find((item) => item.id === line.serviceId);
    if (!service) return [];
    const catalog = Number(service.price_amount);
    return [
      {
        durationMinutes: line.durationMinutes ?? service.duration_minutes,
        line,
        price: line.price ?? { listPrice: catalog, price: catalog },
        service,
      },
    ];
  });
}

export function setBookingLinePrice(
  lines: readonly BookingLine[],
  key: string,
  price: LinePrice,
): BookingLine[] {
  return lines.map((line) => (line.key === key ? { ...line, price } : line));
}

export function setBookingLineDuration(
  lines: readonly BookingLine[],
  key: string,
  durationMinutes: number,
): BookingLine[] {
  return lines.map((line) =>
    line.key === key ? { ...line, durationMinutes } : line,
  );
}

export function moveBookingLine(
  lines: readonly BookingLine[],
  key: string,
  offset: -1 | 1,
): BookingLine[] {
  const next = [...lines];
  const index = next.findIndex((line) => line.key === key);
  const target = index + offset;
  if (index < 0 || target < 0 || target >= next.length) return next;
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function removeBookingLine(
  lines: readonly BookingLine[],
  key: string,
): BookingLine[] {
  return lines.filter((line) => line.key !== key);
}

/** Removes the last copy of a service, so the earlier lines keep their order. */
export function removeLastLineOfService(
  lines: readonly BookingLine[],
  serviceId: string,
): BookingLine[] {
  const last = lines.map((line) => line.serviceId).lastIndexOf(serviceId);
  return lines.filter((_, index) => index !== last);
}

export function countLinesOfService(
  lines: readonly BookingLine[],
  serviceId: string,
): number {
  return lines.filter((line) => line.serviceId === serviceId).length;
}

/** Final prices in line order; undefined when all are catalog prices. */
export function buildPriceAmounts(
  lines: readonly ResolvedBookingLine<BookableService>[],
): number[] | undefined {
  return lines.some(
    ({ price, service }) => price.price !== Number(service.price_amount),
  )
    ? lines.map(({ price }) => price.price)
    : undefined;
}

/** Minutes in line order; undefined when all are catalog durations. */
export function buildDurationMinutes(
  lines: readonly ResolvedBookingLine<BookableService>[],
): number[] | undefined {
  return lines.some(
    ({ durationMinutes, service }) =>
      durationMinutes !== service.duration_minutes,
  )
    ? lines.map(({ durationMinutes }) => durationMinutes)
    : undefined;
}

/** The whole booking's minutes; undefined when it is the catalog total. */
export function getDurationOverride(
  lines: readonly ResolvedBookingLine<BookableService>[],
): number | undefined {
  const durations = buildDurationMinutes(lines);
  return durations ? getVisitDuration(durations) : undefined;
}

/** Prices before discount in line order; undefined when no line has one. */
export function buildListPriceAmounts(
  lines: readonly ResolvedBookingLine<BookableService>[],
): number[] | undefined {
  return lines.some(({ price }) => price.listPrice > price.price)
    ? lines.map(({ price }) => price.listPrice)
    : undefined;
}
