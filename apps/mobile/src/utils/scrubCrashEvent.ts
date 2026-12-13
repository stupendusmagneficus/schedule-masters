/**
 * Removes personal data from a crash event before it leaves the device.
 * Pure and dependency-free so it can be unit-tested; the Sentry adapter plugs
 * it into `beforeSend` and `beforeBreadcrumb`.
 */

const redactedEmail = "[email]";
const redactedPhone = "[phone]";

const emailPattern = /[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[^\s@<>()"',;:]+/g;
// International numbers ("+420 777 123 456"), grouped local numbers
// ("777 123 456", "777-123-456") and plain 9-digit local numbers ("777123456").
const phonePatterns: readonly RegExp[] = [
  /\+\d[\d\s().-]{7,}\d/g,
  /(?<![\d.])\d{3}[\s.-]\d{3}[\s.-]\d{3,4}(?![\d.])/g,
  /(?<![\d.])\d{9}(?![\d.])/g,
];

export function scrubString(value: string): string {
  let result = value.replace(emailPattern, redactedEmail);
  for (const pattern of phonePatterns) {
    result = result.replace(pattern, redactedPhone);
  }
  return result;
}

function scrubValue(value: unknown, depth: number): unknown {
  if (typeof value === "string") return scrubString(value);
  if (depth > 12 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value))
    return value.map((item) => scrubValue(item, depth + 1));
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      scrubValue(item, depth + 1),
    ]),
  );
}

type EventLike = {
  contexts?: { device?: Record<string, unknown> } & Record<string, unknown>;
  request?: Record<string, unknown>;
  server_name?: unknown;
  user?: unknown;
};

/** Scrubs one Sentry event (error or transaction). Never returns null. */
export function scrubCrashEvent<T extends object>(event: T): T {
  const scrubbed = scrubValue(event, 0) as T & EventLike;
  // Identity and network payloads are dropped, not just pattern-scrubbed.
  delete scrubbed.user;
  delete scrubbed.server_name;
  if (scrubbed.request) {
    delete scrubbed.request.data;
    delete scrubbed.request.cookies;
    delete scrubbed.request.headers;
    delete scrubbed.request.query_string;
  }
  if (scrubbed.contexts?.device) delete scrubbed.contexts.device.name;
  return scrubbed;
}

type BreadcrumbLike = { category?: string };

// Console output is free text and touch breadcrumbs carry accessibility
// labels that can contain client names, so both are dropped.
const droppedBreadcrumbCategories = new Set(["console", "touch", "ui.touch"]);

/** Drops free-text breadcrumbs; other breadcrumbs are scrubbed. */
export function scrubBreadcrumb<T extends BreadcrumbLike>(
  breadcrumb: T,
): T | null {
  if (
    breadcrumb.category &&
    droppedBreadcrumbCategories.has(breadcrumb.category)
  )
    return null;
  return scrubValue(breadcrumb, 0) as T;
}
