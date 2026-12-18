/**
 * Selected services are an ordered list in which one service can appear more
 * than once, so every edit addresses a line by its position.
 */
export function moveManualBookingService(
  serviceIds: readonly string[],
  index: number,
  offset: -1 | 1,
): string[] {
  const targetIndex = index + offset;
  if (
    index < 0 ||
    index >= serviceIds.length ||
    targetIndex < 0 ||
    targetIndex >= serviceIds.length
  ) {
    return [...serviceIds];
  }

  const next = [...serviceIds];
  [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
  return next;
}

/** Removes the line at `index` and keeps every other copy of that service. */
export function removeManualBookingServiceAt(
  serviceIds: readonly string[],
  index: number,
): string[] {
  return serviceIds.filter((_, position) => position !== index);
}

/** Removes the last copy of a service, so the earlier lines keep their order. */
export function removeOneManualBookingService(
  serviceIds: readonly string[],
  serviceId: string,
): string[] {
  const index = serviceIds.lastIndexOf(serviceId);
  return index < 0
    ? [...serviceIds]
    : removeManualBookingServiceAt(serviceIds, index);
}

export function countManualBookingService(
  serviceIds: readonly string[],
  serviceId: string,
): number {
  return serviceIds.filter((id) => id === serviceId).length;
}
