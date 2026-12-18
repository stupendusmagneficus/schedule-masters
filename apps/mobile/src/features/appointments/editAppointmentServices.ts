import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Service } from "../../types";
import {
  isRescheduleConflictMessage,
  RescheduleConflictError,
} from "./rescheduleAppointment";

type EditClient = SupabaseClient<Database>;

export type AppointmentServiceLine = {
  readonly priceAmount: number;
  readonly serviceId: string | null;
};

export type AppointmentServicesDraft = {
  readonly priceOverrides: Readonly<Record<string, number>>;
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
    priceAmount: Number(line.price_amount),
    serviceId: line.service_id,
  }));
}

/**
 * The visit's lines as a picker selection. Lines of a deleted or archived
 * service are left out (the master picks a current one); a line price that
 * differs from the catalog becomes that service's price override.
 */
export function toAppointmentServicesDraft(
  lines: readonly AppointmentServiceLine[],
  services: readonly Service[],
): AppointmentServicesDraft {
  const serviceIds: string[] = [];
  const priceOverrides: Record<string, number> = {};
  for (const line of lines) {
    const service = services.find((item) => item.id === line.serviceId);
    if (!service) continue;
    serviceIds.push(service.id);
    if (
      line.priceAmount !== Number(service.price_amount) &&
      priceOverrides[service.id] === undefined
    ) {
      priceOverrides[service.id] = line.priceAmount;
    }
  }
  return { priceOverrides, serviceIds };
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
