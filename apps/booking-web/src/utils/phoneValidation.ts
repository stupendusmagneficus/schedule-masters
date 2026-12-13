/** A loose international phone check: 6 to 15 digits with common separators. */
export function isValidBookingPhone(phone: string): boolean {
  const normalized = phone.trim();
  if (normalized.length > 50) return false;
  if (!/^[+\d\s().\-/]+$/.test(normalized)) return false;
  if ((normalized.match(/\+/g) ?? []).length > 1) return false;
  const digits = normalized.replace(/\D/g, "").length;
  return digits >= 6 && digits <= 15;
}
