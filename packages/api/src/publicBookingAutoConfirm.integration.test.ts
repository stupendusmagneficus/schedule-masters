import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import {
  createAnonymousTestClientWithOwnIp,
  createAuthenticatedTestUser,
  createSupabaseAdminTestClient,
} from "./supabase.integration.helpers";

const url = process.env.SUPABASE_URL;
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const contract = url && publishableKey && serviceRoleKey ? it : it.skip;

contract(
  "creates online bookings as pending by default and confirmed when the master opts in",
  async () => {
    if (!url || !publishableKey || !serviceRoleKey) return;
    const admin = createSupabaseAdminTestClient({ url, serviceRoleKey });
    const anonymous = createAnonymousTestClientWithOwnIp({
      url,
      publishableKey,
    });
    const workspaceId = randomUUID();
    const slug = `autoconfirm-${randomUUID()}`;
    const owner = await createAuthenticatedTestUser({
      admin,
      url,
      publishableKey,
      email: `${slug}@example.test`,
      password: `Test-${slug}!`,
    });
    try {
      await admin.from("workspaces").insert({
        id: workspaceId,
        name: "Auto confirm",
        slug,
        timezone: "Europe/Prague",
      });
      await admin.from("workspace_members").insert({
        role: "owner",
        user_id: owner.user.id,
        workspace_id: workspaceId,
      });
      await admin
        .from("booking_links")
        .insert({ slug, workspace_id: workspaceId });
      const service = await admin
        .from("services")
        .insert({
          duration_minutes: 30,
          name: "Haircut",
          price_amount: 250,
          workspace_id: workspaceId,
        })
        .select("id")
        .single();
      const serviceId = service.data?.id as string;
      await admin.from("availability_rules").insert({
        day_of_week: 1,
        end_local_time: "20:00",
        start_local_time: "08:00",
        valid_from: "2030-01-07",
        workspace_id: workspaceId,
      });

      const book = (startsAt: string, email: string) =>
        anonymous.rpc("create_public_booking_with_services", {
          p_email: email,
          p_idempotency_key: randomUUID(),
          p_locale: "cz",
          p_name: "Anna",
          p_phone: "+420777123456",
          p_service_ids: [serviceId],
          p_slug: slug,
          p_starts_at: startsAt,
        });
      const events = async (appointmentId: string) =>
        (
          await admin
            .from("master_push_outbox")
            .select("event")
            .eq("appointment_id", appointmentId)
        ).data?.map((row) => row.event);
      const emails = async (appointmentId: string) =>
        (
          await admin
            .from("booking_decision_email_outbox")
            .select("decision")
            .eq("appointment_id", appointmentId)
        ).data?.map((row) => row.decision);

      // Default: pending request waits for the master.
      const pending = await book("2030-01-07T09:00:00Z", "a@example.test");
      expect(pending.error).toBeNull();
      expect(pending.data).toMatchObject({ status: "pending" });
      const pendingId = (pending.data as { id: string }).id;
      expect(await events(pendingId)).toEqual(["new_request"]);
      expect(await emails(pendingId)).toContain("request_received");

      // Only the owner may change the setting.
      const settings = {
        p_booking_interval_minutes: 30,
        p_name: "Auto confirm",
        p_notice_minutes: 0,
        p_slug: slug,
        p_workspace_id: workspaceId,
      };
      const outsider = await createAuthenticatedTestUser({
        admin,
        url,
        publishableKey,
        email: `outsider-${slug}@example.test`,
        password: `Test-${slug}!`,
      });
      expect(
        (
          await outsider.client.rpc("update_master_workspace_preferences", {
            ...settings,
            p_auto_confirm: true,
          })
        ).error,
      ).not.toBeNull();
      await admin.auth.admin.deleteUser(outsider.user.id);

      // Omitting the argument keeps the stored value (older app builds).
      expect(
        (
          await owner.client.rpc(
            "update_master_workspace_preferences",
            settings,
          )
        ).error,
      ).toBeNull();
      expect(
        (
          await admin
            .from("workspaces")
            .select("public_booking_auto_confirm")
            .eq("id", workspaceId)
            .single()
        ).data?.public_booking_auto_confirm,
      ).toBe(false);

      const enabled = await owner.client.rpc(
        "update_master_workspace_preferences",
        { ...settings, p_auto_confirm: true },
      );
      expect(enabled.error).toBeNull();

      const confirmed = await book("2030-01-07T10:00:00Z", "b@example.test");
      expect(confirmed.error).toBeNull();
      expect(confirmed.data).toMatchObject({ status: "confirmed" });
      const confirmedId = (confirmed.data as { id: string }).id;
      const row = await admin
        .from("appointments")
        .select("status, confirmed_at, source")
        .eq("id", confirmedId)
        .single();
      expect(row.data?.status).toBe("confirmed");
      expect(row.data?.confirmed_at).not.toBeNull();
      expect(row.data?.source).toBe("public_booking");
      expect(await events(confirmedId)).toEqual(["new_confirmed_booking"]);
      const confirmedEmails = await emails(confirmedId);
      expect(confirmedEmails).toContain("accepted");
      expect(confirmedEmails).not.toContain("request_received");

      // Same conflict checks: the confirmed slot is gone.
      const conflict = await book("2030-01-07T10:00:00Z", "c@example.test");
      expect(conflict.error?.message).toContain("no longer available");

      // The badge / request list keeps counting pending requests only.
      const requests = await owner.client.rpc(
        "list_master_pending_booking_requests",
        { p_workspace_id: workspaceId },
      );
      expect(requests.error).toBeNull();
      expect(requests.data?.map((r) => r.id)).toEqual([pendingId]);

      // Without a human gate one email may hold at most 5 open bookings.
      const repeat = "d@example.test";
      for (const hour of ["11", "12", "13", "14", "15"]) {
        expect(
          (await book(`2030-01-07T${hour}:00:00Z`, repeat)).error,
        ).toBeNull();
      }
      const tooMany = await book("2030-01-07T16:00:00Z", repeat);
      expect(tooMany.error?.message).toContain("Too many pending requests");
    } finally {
      await admin.from("workspaces").delete().eq("id", workspaceId);
      await admin.auth.admin.deleteUser(owner.user.id);
    }
  },
  30_000,
);
