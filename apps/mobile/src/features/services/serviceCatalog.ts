import {
  type Database,
  parseServiceTranslations,
  type ServiceLocale,
  type ServiceTranslations,
} from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";
import { FunctionsHttpError } from "@supabase/supabase-js";

import type { Service } from "../../types";
import { parseDurationMinutes } from "./durationPicker";

/** Masters in Czechia price services in Czech crowns or euros only. */
export const serviceCurrencies = ["CZK", "EUR"] as const;
export type ServiceCurrency = (typeof serviceCurrencies)[number];

export type ServiceDraft = {
  /** Online booking step in minutes; empty uses the workspace step. */
  readonly bookingIntervalMinutes?: string;
  readonly bufferAfterMinutes: string;
  readonly bufferBeforeMinutes: string;
  readonly currency: string;
  readonly category: string;
  readonly description: string;
  readonly durationMinutes: string;
  readonly name: string;
  readonly priceAmount: string;
  readonly sortOrder: string;
  readonly sourceLocale?: ServiceLocale;
  readonly translations?: ServiceTranslations;
};

export type ServiceValidationError =
  | "bookingIntervalMinutes"
  | "bufferAfterMinutes"
  | "bufferBeforeMinutes"
  | "currency"
  | "description"
  | "durationMinutes"
  | "name"
  | "priceAmount"
  | "sortOrder";

export type ServiceCatalogStatus = "active" | "archived";

export type ServiceCatalogFilters = {
  readonly category: string | null;
  readonly query: string;
  readonly status: ServiceCatalogStatus;
};

type ServiceClient = SupabaseClient<Database>;

export type ServiceTranslationQuota = {
  readonly limit: number;
  readonly remaining: number;
  readonly resetsAt: string;
  readonly used: number;
};

export type ServiceTranslationResult = {
  readonly quota: ServiceTranslationQuota;
  readonly translations: ServiceTranslations;
};

export class ServiceTranslationQuotaExceededError extends Error {
  readonly quota: ServiceTranslationQuota | null;

  constructor(quota: ServiceTranslationQuota | null) {
    super("translation_quota_exceeded");
    this.name = "ServiceTranslationQuotaExceededError";
    this.quota = quota;
  }
}

const serviceFields =
  "id, name, category, description, duration_minutes, booking_interval_minutes, buffer_before_minutes, buffer_after_minutes, price_amount, currency, is_active, sort_order, archived_at, source_locale, translations";

export function getServiceCategories(services: readonly Service[]): string[] {
  return [
    ...new Set(
      services.map((service) => service.category?.trim() ?? "").filter(Boolean),
    ),
  ].sort((left, right) => left.localeCompare(right));
}

export function filterServices(
  services: readonly Service[],
  filters: ServiceCatalogFilters,
): Service[] {
  const query = normalizeSearchText(filters.query);

  return services.filter((service) => {
    const isActive = service.is_active && !service.archived_at;
    if (filters.status === "active" ? !isActive : isActive) return false;

    if (filters.category !== null) {
      const category = service.category?.trim() ?? "";
      if (category !== filters.category) return false;
    }

    if (!query) return true;
    return [service.name, service.description ?? ""].some((value) =>
      normalizeSearchText(value).includes(query),
    );
  });
}

export type ServiceCategoryGroup = {
  /** Trimmed category name; empty for services without a category. */
  readonly category: string;
  readonly services: readonly Service[];
};

/**
 * Groups services by category in list order (sort order, then name), the
 * same order the public booking page uses. Uncategorized services go last.
 */
export function groupServicesByCategory(
  services: readonly Service[],
): ServiceCategoryGroup[] {
  const groups = new Map<string, Service[]>();
  for (const service of services) {
    const category = service.category?.trim() ?? "";
    const group = groups.get(category);
    if (group) group.push(service);
    else groups.set(category, [service]);
  }
  const entries = [...groups.entries()];
  return [
    ...entries.filter(([category]) => category !== ""),
    ...entries.filter(([category]) => category === ""),
  ].map(([category, items]) => ({ category, services: items }));
}

export type ServiceSortOrderChange = {
  readonly id: string;
  readonly sortOrder: number;
};

const categorySortStep = 1000;
const serviceSortStep = 10;

/**
 * Renumbers service sort orders so categories follow `orderedCategories`
 * while services keep their order inside each category. Returns only the
 * services whose sort order changes.
 */
export function planCategoryOrder(
  services: readonly Service[],
  orderedCategories: readonly string[],
): ServiceSortOrderChange[] {
  const groups = groupServicesByCategory(services);
  const rank = new Map(orderedCategories.map((name, index) => [name, index]));
  const ordered = [...groups].sort(
    (left, right) =>
      (rank.get(left.category) ?? Number.MAX_SAFE_INTEGER) -
      (rank.get(right.category) ?? Number.MAX_SAFE_INTEGER),
  );
  const changes: ServiceSortOrderChange[] = [];
  ordered.forEach((group, groupIndex) => {
    group.services.forEach((service, serviceIndex) => {
      const sortOrder = Math.min(
        100_000,
        groupIndex * categorySortStep + serviceIndex * serviceSortStep,
      );
      if (service.sort_order !== sortOrder) {
        changes.push({ id: service.id, sortOrder });
      }
    });
  });
  return changes;
}

export async function updateServiceSortOrders(
  client: ServiceClient,
  workspaceId: string,
  changes: readonly ServiceSortOrderChange[],
): Promise<void> {
  for (const change of changes) {
    const { error } = await client
      .from("services")
      .update({ sort_order: change.sortOrder })
      .eq("id", change.id)
      .eq("workspace_id", workspaceId);
    if (error) throw new Error(error.message);
  }
}

function normalizeSearchText(value: string): string {
  return value
    .trim()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();
}

export function createServiceDraft(
  service?: Service | null,
  defaultLocale: ServiceLocale = "cz",
): ServiceDraft {
  return {
    bookingIntervalMinutes:
      service?.booking_interval_minutes == null
        ? ""
        : String(service.booking_interval_minutes),
    bufferAfterMinutes: String(service?.buffer_after_minutes ?? 0),
    bufferBeforeMinutes: String(service?.buffer_before_minutes ?? 0),
    currency: service?.currency ?? "CZK",
    category: service?.category ?? "",
    description: service?.description ?? "",
    durationMinutes: String(service?.duration_minutes ?? 60),
    name: service?.name ?? "",
    priceAmount: String(service?.price_amount ?? 0),
    sortOrder: String(service?.sort_order ?? 0),
    sourceLocale: service?.source_locale ?? defaultLocale,
    translations: service?.translations ?? {},
  };
}

export function validateServiceDraft(
  draft: ServiceDraft,
): ServiceValidationError | null {
  const name = draft.name.trim();
  if (!name || name.length > 120) return "name";
  if (draft.description.trim().length > 1000) return "description";

  if (parseDurationMinutes(draft.durationMinutes, true) === null) {
    return "durationMinutes";
  }
  const bookingInterval = draft.bookingIntervalMinutes?.trim() ?? "";
  if (
    bookingInterval &&
    (!isIntegerInRange(bookingInterval, 5, 420) ||
      Number(bookingInterval) % 5 !== 0)
  ) {
    return "bookingIntervalMinutes";
  }
  if (!isIntegerInRange(draft.bufferBeforeMinutes, 0, 240)) {
    return "bufferBeforeMinutes";
  }
  if (!isIntegerInRange(draft.bufferAfterMinutes, 0, 240)) {
    return "bufferAfterMinutes";
  }

  const price = Number(draft.priceAmount);
  if (!Number.isFinite(price) || price < 0 || price > 1_000_000) {
    return "priceAmount";
  }
  if (
    !serviceCurrencies.includes(
      draft.currency.trim().toUpperCase() as ServiceCurrency,
    )
  ) {
    return "currency";
  }
  if (!isIntegerInRange(draft.sortOrder, 0, 100_000)) return "sortOrder";
  return null;
}

export async function listServices(
  client: ServiceClient,
  workspaceId: string,
): Promise<Service[]> {
  const { data, error } = await client
    .from("services")
    .select(serviceFields)
    .eq("workspace_id", workspaceId)
    .order("is_active", { ascending: false })
    .order("sort_order")
    .order("name");
  if (error) throw new Error(error.message);
  return (data ?? []).map((service) => ({
    ...service,
    translations: parseServiceTranslations(service.translations),
  }));
}

export async function createService(
  client: ServiceClient,
  workspaceId: string,
  draft: ServiceDraft,
): Promise<Service> {
  const { data, error } = await client
    .from("services")
    .insert({
      ...toServiceInput(draft),
      is_active: true,
      workspace_id: workspaceId,
    })
    .select(serviceFields)
    .single();
  if (error) throw new Error(error.message);
  return { ...data, translations: parseServiceTranslations(data.translations) };
}

export async function updateService(
  client: ServiceClient,
  workspaceId: string,
  serviceId: string,
  draft: ServiceDraft,
): Promise<Service> {
  const { data, error } = await client
    .from("services")
    .update(toServiceInput(draft))
    .eq("id", serviceId)
    .eq("workspace_id", workspaceId)
    .select(serviceFields)
    .single();
  if (error) throw new Error(error.message);
  return { ...data, translations: parseServiceTranslations(data.translations) };
}

export async function archiveService(
  client: ServiceClient,
  workspaceId: string,
  serviceId: string,
): Promise<void> {
  const { error } = await client
    .from("services")
    .update({ archived_at: new Date().toISOString(), is_active: false })
    .eq("id", serviceId)
    .eq("workspace_id", workspaceId);
  if (error) throw new Error(error.message);
}

export async function restoreService(
  client: ServiceClient,
  workspaceId: string,
  serviceId: string,
): Promise<void> {
  const { error } = await client
    .from("services")
    .update({ archived_at: null, is_active: true })
    .eq("id", serviceId)
    .eq("workspace_id", workspaceId);
  if (error) throw new Error(error.message);
}

export async function suggestServiceTranslations(
  client: ServiceClient,
  workspaceId: string,
  input: Pick<
    ServiceDraft,
    "category" | "description" | "name" | "sourceLocale"
  >,
): Promise<ServiceTranslationResult> {
  const { data, error } = await client.functions.invoke(
    "translate-service-content",
    {
      body: {
        category: input.category.trim() || null,
        description: input.description.trim() || null,
        name: input.name.trim(),
        sourceLocale: input.sourceLocale,
        workspaceId,
      },
    },
  );
  if (error) {
    if (
      error instanceof FunctionsHttpError &&
      error.context instanceof Response
    ) {
      const body = (await error.context
        .clone()
        .json()
        .catch(() => null)) as Record<string, unknown> | null;
      if (body?.error === "translation_quota_exceeded") {
        throw new ServiceTranslationQuotaExceededError(
          parseServiceTranslationQuota(body.quota),
        );
      }
    }
    throw new Error(error.message);
  }
  if (!data || typeof data.translations !== "object") {
    throw new Error("Translation response is invalid");
  }
  const translations = parseServiceTranslations(data.translations);
  if (Object.keys(translations).length !== 4) {
    throw new Error("Translation response is incomplete");
  }
  const quota = parseServiceTranslationQuota(data.quota);
  if (!quota) throw new Error("Translation quota response is invalid");
  return { translations, quota };
}

function parseServiceTranslationQuota(
  value: unknown,
): ServiceTranslationQuota | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const quota = value as Record<string, unknown>;
  if (
    typeof quota.used !== "number" ||
    typeof quota.limit !== "number" ||
    typeof quota.remaining !== "number" ||
    typeof quota.resetsAt !== "string" ||
    !Number.isInteger(quota.used) ||
    !Number.isInteger(quota.limit) ||
    !Number.isInteger(quota.remaining) ||
    Number.isNaN(Date.parse(quota.resetsAt))
  ) {
    return null;
  }
  return {
    used: quota.used,
    limit: quota.limit,
    remaining: quota.remaining,
    resetsAt: quota.resetsAt,
  };
}

function toServiceInput(draft: ServiceDraft) {
  const bookingInterval = draft.bookingIntervalMinutes?.trim() ?? "";
  return {
    booking_interval_minutes: bookingInterval ? Number(bookingInterval) : null,
    buffer_after_minutes: Number(draft.bufferAfterMinutes),
    buffer_before_minutes: Number(draft.bufferBeforeMinutes),
    currency: draft.currency.trim().toUpperCase(),
    category: capitalizeFirstLetter(draft.category.trim()) || null,
    description: draft.description.trim() || null,
    duration_minutes: Number(draft.durationMinutes),
    name: capitalizeFirstLetter(draft.name.trim()),
    price_amount: Number(draft.priceAmount),
    sort_order: Number(draft.sortOrder),
    source_locale: draft.sourceLocale ?? "cz",
    translations: draft.translations ?? {},
  };
}

/** "gel manicure" → "Gel manicure"; the rest of the text stays as typed. */
export function capitalizeFirstLetter(value: string): string {
  const first = value.charAt(0);
  return first ? first.toLocaleUpperCase() + value.slice(1) : value;
}

function isIntegerInRange(value: string, min: number, max: number): boolean {
  const number = Number(value);
  return Number.isInteger(number) && number >= min && number <= max;
}
