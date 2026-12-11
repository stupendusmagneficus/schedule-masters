import type { Service } from "../../types";

type CustomerVisitSummary = {
  readonly service_name: string;
  readonly starts_at: string;
  readonly status: string;
};

const cancelledStatuses = new Set([
  "cancelled_by_customer",
  "cancelled_by_master",
]);

// Multi-service bookings store their names joined like this in the snapshot.
const serviceNameSeparator = " + ";

/**
 * Returns the active service ids of the client's latest non-cancelled visit,
 * or an empty list when that visit's services no longer all exist.
 */
export function getLastCustomerServiceIds(
  visits: readonly CustomerVisitSummary[],
  services: readonly Pick<Service, "id" | "name">[],
): string[] {
  const lastVisit = [...visits]
    .filter((visit) => !cancelledStatuses.has(visit.status))
    .sort((left, right) => right.starts_at.localeCompare(left.starts_at))[0];
  if (!lastVisit) return [];

  const byName = new Map(
    services.map((service) => [normalizeName(service.name), service.id]),
  );
  const ids = lastVisit.service_name
    .split(serviceNameSeparator)
    .map((name) => byName.get(normalizeName(name)));
  return ids.every((id): id is string => Boolean(id)) ? ids : [];
}

function normalizeName(name: string): string {
  return name.trim().toLocaleLowerCase();
}
