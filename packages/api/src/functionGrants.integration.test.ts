import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  createAnonymousTestClientWithOwnIp,
  createSupabaseAdminTestClient,
} from "./supabase.integration.helpers";

const url = process.env.SUPABASE_URL;
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const contract = url && publishableKey && serviceRoleKey ? it : it.skip;

const PERMISSION_DENIED = "42501";

describe("function EXECUTE grants", () => {
  contract("denies anonymous visitors on master-only RPCs", async () => {
    if (!url || !publishableKey) throw new Error("Local config required");
    const anonymous = createAnonymousTestClientWithOwnIp({
      url,
      publishableKey,
    });
    const id = randomUUID();
    const calls: [string, Record<string, unknown>][] = [
      [
        "set_appointment_status",
        { p_appointment_id: id, p_status: "confirmed", p_reason: null },
      ],
      [
        "bootstrap_master_workspace",
        {
          p_name: "Studio",
          p_slug: `studio-${id}`,
          p_locale: "cz",
          p_service_name: "Cut",
          p_duration_minutes: 30,
          p_price_amount: 100,
          p_start_local_time: "09:00",
          p_end_local_time: "17:00",
          p_working_days: [1],
          p_booking_interval_minutes: 30,
        },
      ],
      [
        "list_master_appointments",
        {
          p_workspace_id: id,
          p_from_date: "2030-01-01",
          p_to_date: "2030-01-31",
        },
      ],
      ["delete_my_account", { p_confirmation: "DELETE" }],
    ];
    for (const [name, args] of calls) {
      const result = await anonymous.rpc(name as never, args as never);
      expect(result.error?.code, name).toBe(PERMISSION_DENIED);
    }
  });

  contract(
    "keeps the public booking path callable by anonymous visitors",
    async () => {
      if (!url || !publishableKey || !serviceRoleKey)
        throw new Error("Local config required");
      const admin = createSupabaseAdminTestClient({ url, serviceRoleKey });
      const anonymous = createAnonymousTestClientWithOwnIp({
        url,
        publishableKey,
      });
      const workspaceId = randomUUID();
      const slug = `grants-${randomUUID()}`;
      expect(
        (
          await admin.from("workspaces").insert({
            id: workspaceId,
            slug,
            name: "Grants studio",
            timezone: "Europe/Prague",
          })
        ).error,
      ).toBeNull();
      expect(
        (
          await admin
            .from("booking_links")
            .insert({ workspace_id: workspaceId, slug })
        ).error,
      ).toBeNull();
      const service = await admin
        .from("services")
        .insert({
          workspace_id: workspaceId,
          name: "Haircut",
          duration_minutes: 30,
          price_amount: 250,
        })
        .select("id")
        .single();
      expect(service.error).toBeNull();
      expect(
        (
          await admin.from("availability_rules").insert({
            workspace_id: workspaceId,
            day_of_week: 1,
            start_local_time: "08:00",
            end_local_time: "20:00",
            valid_from: "2030-01-07",
          })
        ).error,
      ).toBeNull();

      const context = await anonymous.rpc("get_public_booking_context", {
        p_slug: slug,
      });
      expect(context.error).toBeNull();
      expect(context.data).toBeTruthy();

      const slots = await anonymous.rpc("get_public_available_slots", {
        p_slug: slug,
        p_service_id: service.data?.id ?? "",
        p_date: "2030-01-07",
      });
      expect(slots.error).toBeNull();

      const booking = await anonymous.rpc("create_public_booking", {
        p_slug: slug,
        p_service_id: service.data?.id ?? "",
        p_name: "Anna",
        p_email: `${slug}@example.test`,
        p_phone: "+420777123456",
        p_starts_at: "2030-01-07T09:00:00Z",
        p_idempotency_key: randomUUID(),
        p_locale: "cz",
      });
      expect(booking.error).toBeNull();
    },
  );
});
