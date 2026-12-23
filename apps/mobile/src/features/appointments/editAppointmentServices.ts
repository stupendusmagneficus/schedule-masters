import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Service } from "../../types";
import { type LinePriceOverrides, setLinePrice } from "./linePrice";
import {
  isRescheduleConflictMessage,
  RescheduleConflictError,
} from "./rescheduleAppointment";

type EditClient = SupabaseClient<Database>;

export type AppointmentServiceLine = {
  readonly durationMinutes: number;
  /** Price before the line's own discount; null without one. */
  readonly listPriceAmount: number | null;
  readonly priceAmount: number;
  readonly serviceId: string | null;
  readonly serviceName: string;
};

export type AppointmentServicesDraft = LinePriceOverrides & {
  readonly serviceIds: readonly string[];
};

export async function loadAppointmentServiceLines(
  client: EditClient,
  workspaceId: string,
  appointmentId: string,
): Promise<AppointmentServiceLine[]> {
  const { data, error } = await client.rpc("list_master_appointment_services", {
    p_appointment_id: appointmentId,
    p_workspace_id: workspaceId,
  });
  if (error) throw new Error(error.message);
  return (data ?? []).map((line) => ({
    durationMinutes: line.duration_minutes,
    // Absent until the backend has line discounts.
    listPriceAmount:
      line.list_price_amount == null ? null : Number(line.list_price_amount),
    priceAmount: Number(line.price_amount),
    serviceId: line.service_id,
    serviceName: line.service_name,
  }));
}

/**
 * The visit's lines as a picker selection. Lines of a deleted or archived
 * service are left out (the master picks a current one); a line price that
 * differs from the catalog becomes that service's price override, with its
 * price before discount.
 */
export function toAppointmentServicesDraft(
  lines: readonly Pick<
    AppointmentServiceLine,
    "listPriceAmount" | "priceAmount" | "serviceId"
  >[],
  services: readonly Service[],
): AppointmentServicesDraft {
  const serviceIds: string[] = [];
  let overrides: LinePriceOverrides = { listPrices: {}, priceOverrides: {} };
  for (const line of lines) {
    const service = services.find((item) => item.id === line.serviceId);
    if (!service) continue;
    if (!serviceIds.includes(service.id)) {
      overrides = setLinePrice(overrides, service, {
        listPrice: line.listPriceAmount ?? line.priceAmount,
        price: line.priceAmount,
      });
    }
    serviceIds.push(service.id);
  }
  return { ...overrides, serviceIds };
}

export async function updateAppointmentServices(
  client: EditClient,
  workspaceId: string,
  appointmentId: string,
  serviceIds: readonly string[],
  priceAmounts: readonly number[] | undefined,
  options: { readonly allowOverlap?: boolean } = {},
): Promise<void> {
  const { error } = await client.rpc("update_master_appointment_services", {
    p_appointment_id: appointmentId,
    p_service_ids: [...serviceIds],
    p_workspace_id: workspaceId,
    ...(priceAmounts ? { p_price_amounts: [...priceAmounts] } : {}),
    ...(options.allowOverlap ? { p_allow_overlap: true } : {}),
  });
  if (!error) return;
  if (isRescheduleConflictMessage(error.message)) {
    throw new RescheduleConflictError();
  }
  throw new Error(error.message);
}
