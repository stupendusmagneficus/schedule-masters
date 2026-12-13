import type { CustomerProfile } from "./customerDirectory";

export const RECENT_CUSTOMER_LIMIT = 5;
/** Below this size the whole list fits on a screen; "Recent" would repeat it. */
export const RECENT_CUSTOMER_MIN_LIST = 8;

export type CustomerSection = {
  readonly key: string;
  readonly title: string;
  readonly customers: readonly CustomerProfile[];
};

/**
 * Splits the client list into a predictable structure (pilot feedback 13.12,
 * item 3): an optional "Recent" group (latest completed visits first) and the
 * whole list A–Z under first-letter headers. Names that do not start with a
 * letter go under "#", after the letters.
 */
export function buildCustomerSections(
  customers: readonly CustomerProfile[],
  locale: string,
  recentTitle: string,
  { includeRecent = true }: { readonly includeRecent?: boolean } = {},
): CustomerSection[] {
  const collator = new Intl.Collator(locale, { sensitivity: "base" });
  const sorted = [...customers].sort(
    (left, right) =>
      collator.compare(left.name.trim(), right.name.trim()) ||
      left.id.localeCompare(right.id),
  );

  const sections: CustomerSection[] = [];
  if (includeRecent && customers.length >= RECENT_CUSTOMER_MIN_LIST) {
    const recent = customers
      .filter((customer) => customer.last_completed_visit_at)
      .sort((left, right) =>
        (right.last_completed_visit_at ?? "").localeCompare(
          left.last_completed_visit_at ?? "",
        ),
      )
      .slice(0, RECENT_CUSTOMER_LIMIT);
    if (recent.length > 0) {
      sections.push({ customers: recent, key: "recent", title: recentTitle });
    }
  }

  const byLetter = new Map<string, CustomerProfile[]>();
  const other: CustomerProfile[] = [];
  for (const customer of sorted) {
    const letter = getCustomerSectionLetter(customer.name, locale);
    if (letter === null) {
      other.push(customer);
      continue;
    }
    const group = byLetter.get(letter);
    if (group) group.push(customer);
    else byLetter.set(letter, [customer]);
  }
  for (const [letter, group] of byLetter) {
    sections.push({ customers: group, key: `letter-${letter}`, title: letter });
  }
  if (other.length > 0) {
    sections.push({ customers: other, key: "other", title: "#" });
  }
  return sections;
}

export function getCustomerSectionLetter(
  name: string,
  locale: string,
): string | null {
  const first = Array.from(name.trim())[0];
  if (!first || !/\p{L}/u.test(first)) return null;
  return first.toLocaleUpperCase(locale);
}
