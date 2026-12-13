import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import {
  createAnonymousTestClientWithOwnIp,
  createSupabaseAdminTestClient,
} from "./supabase.integration.helpers";

const url = process.env.SUPABASE_URL;
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const contract = url && publishableKey && serviceRoleKey ? it : it.skip;

async function createBookableWorkspace(
  admin: ReturnType<typeof createSupabaseAdminTestClient>,
  prefix: string,
) {
  const workspaceId = randomUUID();
  const slug = `${prefix}-${randomUUID()}`;
  await admin.from("workspaces").insert({
    id: workspaceId,
    name: "Days and phone",
    slug,
    timezone: "Europe/Prague",
  });
  await admin.from("booking_links").insert({ slug, workspace_id: workspaceId });
  const service = await admin
    .from("services")
    .insert({
      duration_minutes: 60,
      name: "Manicure",
      price_amount: 500,
      workspace_id: workspaceId,
    })
    .select("id")
    .single();
  // Mondays only, 09:00–12:00 Prague time.
  await admin.from("availability_rules").insert({
    day_of_week: 1,
    end_local_time: "12:00",
    start_local_time: "09:00",
    valid_from: "2030-01-07",
    workspace_id: workspaceId,
  });
  return { serviceId: service.data?.id as string, slug, workspaceId };
}

contract(
  "lists free days with the first free time for the selected services",
  async () => {
    if (!url || !publishableKey || !serviceRoleKey) return;
    const admin = createSupabaseAdminTestClient({ url, serviceRoleKey });
    const anonymous = createAnonymousTestClientWithOwnIp({
      url,
      publishableKey,
    });
    const { serviceId, slug, workspaceId } = await createBookableWorkspace(
      admin,
      "days",
    );
    try {
      const days = await anonymous.rpc("get_public_available_days", {
        p_days: 8,
        p_from: "2030-01-06",
        p_service_ids: [serviceId],
        p_slug: slug,
      });
      expect(days.error).toBeNull();
      expect(days.data).toHaveLength(8);
      const monday = days.data?.find((day) => day.day === "2030-01-07");
      expect(monday?.slot_count).toBeGreaterThan(0);
      expect(new Date(monday?.first_starts_at ?? "").toISOString()).toBe(
        "2030-01-07T08:00:00.000Z",
      );
      const sunday = days.data?.find((day) => day.day === "2030-01-06");
      expect(sunday?.slot_count).toBe(0);
      expect(sunday?.first_starts_at).toBeNull();

      for (const invalid of [
        { p_days: 0 },
        { p_days: 32 },
        { p_from: "2020-01-01" },
      ]) {
        const result = await anonymous.rpc("get_public_available_days", {
          p_days: 7,
          p_from: "2030-01-06",
          p_service_ids: [serviceId],
          p_slug: slug,
          ...invalid,
        });
        expect(result.error?.message).toContain("Invalid availability window");
      }

      const unknown = await anonymous.rpc("get_public_available_days", {
        p_from: "2030-01-06",
        p_service_ids: [serviceId],
        p_slug: `missing-${randomUUID()}`,
      });
      expect(unknown.error).toBeNull();
      expect(unknown.data?.every((day) => day.slot_count === 0)).toBe(true);
    } finally {
      await admin.from("workspaces").delete().eq("id", workspaceId);
    }
  },
  30_000,
);

contract(
  "accepts a phone without an email and limits open requests per phone",
  async () => {
    if (!url || !publishableKey || !serviceRoleKey) return;
    const admin = createSupabaseAdminTestClient({ url, serviceRoleKey });
    const anonymous = createAnonymousTestClientWithOwnIp({
      url,
      publishableKey,
    });
    const { serviceId, slug, workspaceId } = await createBookableWorkspace(
      admin,
      "phone",
    );
    const book = (
      startsAt: string,
      contact: { email: string; phone: string },
    ) =>
      anonymous.rpc("create_public_booking_with_services", {
        p_email: contact.email,
        p_idempotency_key: randomUUID(),
        p_locale: "cz",
        p_name: "Petra",
        p_phone: contact.phone,
        p_service_ids: [serviceId],
        p_slug: slug,
        p_starts_at: startsAt,
      });
    try {
      const missing = await book("2030-01-07T08:00:00Z", {
        email: "",
        phone: " ",
      });
      expect(missing.error?.message).toContain(
        "Customer phone or email is required",
      );
      const badPhone = await book("2030-01-07T08:00:00Z", {
        email: "",
        phone: "call me",
      });
      expect(badPhone.error?.message).toContain(
        "Valid customer phone is required",
      );
      const badEmail = await book("2030-01-07T08:00:00Z", {
        email: "not-an-email",
        phone: "+420 777 123 456",
      });
      expect(badEmail.error?.message).toContain(
        "Valid customer email is required",
      );

      const phoneOnly = { email: "", phone: "+420 777 123 456" };
      const first = await book("2030-01-07T08:00:00Z", phoneOnly);
      expect(first.error).toBeNull();
      const appointment = await admin
        .from("appointments")
        .select("customer_id")
        .eq("id", (first.data as { id: string }).id)
        .single();
      expect(appointment.error).toBeNull();
      const customer = await admin
        .from("customers")
        .select("email, phone")
        .eq("id", appointment.data?.customer_id as string)
        .single();
      expect(customer.data).toMatchObject({
        email: null,
        phone: "+420 777 123 456",
      });
      const emails = await admin
        .from("booking_decision_email_outbox")
        .select("id")
        .eq("appointment_id", (first.data as { id: string }).id);
      expect(emails.data).toEqual([]);

      expect((await book("2030-01-07T09:00:00Z", phoneOnly)).error).toBeNull();
      expect((await book("2030-01-07T10:00:00Z", phoneOnly)).error).toBeNull();
      const tooMany = await book("2030-01-14T08:00:00Z", phoneOnly);
      expect(tooMany.error?.message).toContain("Too many pending requests");
    } finally {
      await admin.from("workspaces").delete().eq("id", workspaceId);
    }
  },
  30_000,
);
