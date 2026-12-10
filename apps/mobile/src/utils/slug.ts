export function normalizeBookingSlug(value: string): string {
  return normalizeBookingSlugInput(value).replace(/-$/, "");
}

/**
 * Normalizes a booking link while the master is still typing. A trailing
 * hyphen stays, otherwise "anna-" would lose its hyphen before "nails" is
 * typed; normalizeBookingSlug removes it once the field is left.
 */
export function normalizeBookingSlugInput(value: string): string {
  return value
    .trimStart()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-/, "");
}
