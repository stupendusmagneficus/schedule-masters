import type { Database } from "@schedule-app/api";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Service } from "../../types";
import { type BookingLine, createBookingLine } from "./bookingLines";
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
 * The visit's lines as a picker selection, each with its own saved price and
 * duration.
 * Lines of a deleted or archived service are left out (the master picks a
 * current one).
 */
export function toBookingLines(
  lines: readonly Pick<
    AppointmentServiceLine,
    "durationMinutes" | "listPriceAmount" | "priceAmount" | "serviceId"
  >[],
  services: readonly Service[],
): BookingLine[] {
  return lines.flatMap(
    ({ durationMinutes, listPriceAmount, priceAmount, serviceId }) =>
      serviceId !== null && services.some((item) => item.id === serviceId)
        ? [
            createBookingLine(
              serviceId,
              { listPrice: listPriceAmount ?? priceAmount, price: priceAmount },
              durationMinutes,
            ),
          ]
        : [],
  );
}

export async function updateAppointmentServices(
  client: EditClient,
  workspaceId: string,
  appointmentId: string,
  serviceIds: readonly string[],
  priceAmounts: readonly number[] | undefined,
  options: {
    readonly allowOverlap?: boolean;
    /** Minutes per service; omitted when all are catalog durations. */
    readonly durations?: readonly number[];
  } = {},
): Promise<void> {
  const { error } = await client.rpc("update_master_appointment_services", {
    p_appointment_id: appointmentId,
    p_service_ids: [...serviceIds],
    p_workspace_id: workspaceId,
    ...(priceAmounts ? { p_price_amounts: [...priceAmounts] } : {}),
    ...(options.durations
      ? { p_duration_minutes: [...options.durations] }
      : {}),
    ...(options.allowOverlap ? { p_allow_overlap: true } : {}),
  });
  if (!error) return;
  if (isRescheduleConflictMessage(error.message)) {
    throw new RescheduleConflictError();
  }
  throw new Error(error.message);
}
