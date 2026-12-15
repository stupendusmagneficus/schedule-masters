import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  createAuthenticatedTestUser,
  createSupabaseAdminTestClient,
} from "./supabase.integration.helpers";

const url = process.env.SUPABASE_URL;
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const contract = url && publishableKey && serviceRoleKey ? it : it.skip;

async function fixture() {
  if (!url || !publishableKey || !serviceRoleKey)
    throw new Error("Local integration configuration required");
  const admin = createSupabaseAdminTestClient({ url, serviceRoleKey });
  const workspaceId = randomUUID();
  const customerId = randomUUID();
  const slug = `eet-${randomUUID()}`;
  const owner = await createAuthenticatedTestUser({
    admin,
    url,
    publishableKey,
    email: `${slug}@example.test`,
    password: `Test-${slug}!`,
  });
  expect(
    (
      await admin.from("workspaces").insert({
        id: workspaceId,
        name: "EET studio",
        slug,
        timezone: "Europe/Prague",
      })
    ).error,
  ).toBeNull();
  expect(
    (
      await admin.from("workspace_members").insert({
        role: "owner",
        user_id: owner.user.id,
        workspace_id: workspaceId,
      })
    ).error,
  ).toBeNull();
  expect(
    (
      await admin.from("customers").insert({
        id: customerId,
        name: "EET customer",
        workspace_id: workspaceId,
      })
    ).error,
  ).toBeNull();
  const startsAt = "2030-05-06T08:00:00.000Z";
  const endsAt = "2030-05-06T09:00:00.000Z";
  const appointment = await admin
    .from("appointments")
    .insert({
      currency_snapshot: "CZK",
      customer_id: customerId,
      duration_minutes_snapshot: 60,
      ends_at: endsAt,
      occupied_range: `[${startsAt},${endsAt})`,
      price_amount_snapshot: 800,
      service_name_snapshot: "EET service",
      source: "master_created",
      starts_at: startsAt,
      status: "completed",
      workspace_id: workspaceId,
    })
    .select("id")
    .single();
  expect(appointment.error).toBeNull();
  const appointmentId = appointment.data?.id;
  if (!appointmentId) throw new Error("Appointment was not created");
  return { admin, appointmentId, owner, workspaceId };
}

describe("EET registration", () => {
  contract(
    "queues contact payments once EET is on and keeps the sale for resends",
    async () => {
      const { admin, appointmentId, owner, workspaceId } = await fixture();
      const client = owner.client;

      expect(
        (
          await client.rpc("get_master_eet_settings", {
            p_workspace_id: workspaceId,
          })
        ).data,
      ).toBeNull();
      const saved = await client.rpc("save_master_eet_settings", {
        p_eic: " cz00000019 ",
        p_enabled: false,
        p_environment: "playground",
        p_unit_id: 141,
        p_workspace_id: workspaceId,
      });
      expect(saved.error).toBeNull();
      expect(saved.data).toMatchObject({
        eic: "CZ00000019",
        enabled: false,
        hasCertificate: false,
        unitId: 141,
      });
      const withoutCertificate = await client.rpc("save_master_eet_settings", {
        p_eic: "CZ00000019",
        p_enabled: true,
        p_unit_id: 141,
        p_workspace_id: workspaceId,
      });
      expect(withoutCertificate.error?.message).toContain(
        "certificate is required",
      );

      // Before EET is on, payments are not registered.
      const early = await client.rpc("record_master_appointment_payment", {
        p_amount: 100,
        p_appointment_id: appointmentId,
        p_method: "cash",
      });
      expect(early.error).toBeNull();

      const storedByMaster = await client.rpc("store_eet_certificate", {
        p_certificate: { p12: "x", password: "y" },
        p_certificate_eic: "CZ00000019",
        p_not_after: "2031-01-01T00:00:00Z",
        p_workspace_id: workspaceId,
      });
      expect(storedByMaster.error?.code).toBe("42501");
      for (const p12 of ["first", "second"]) {
        const stored = await admin.rpc("store_eet_certificate", {
          p_certificate: { p12, password: "secret" },
          p_certificate_eic: "CZ00000019",
          p_not_after: "2031-01-01T00:00:00Z",
          p_workspace_id: workspaceId,
        });
        expect(stored.error).toBeNull();
      }
      const enabled = await client.rpc("save_master_eet_settings", {
        p_eic: "CZ00000019",
        p_enabled: true,
        p_environment: "playground",
        p_unit_id: 141,
        p_workspace_id: workspaceId,
      });
      expect(enabled.error).toBeNull();
      expect(enabled.data).toMatchObject({
        certificateEic: "CZ00000019",
        enabled: true,
        hasCertificate: true,
      });
      expect(JSON.stringify(enabled.data)).not.toContain("secret");

      const cash = await client.rpc("record_master_appointment_payment", {
        p_amount: 500,
        p_appointment_id: appointmentId,
        p_method: "cash",
      });
      expect(cash.error).toBeNull();
      expect(cash.data).toMatchObject({
        payment: { eet: { receiptNumber: "1", status: "pending" } },
      });
      const transfer = await client.rpc("record_master_appointment_payment", {
        p_amount: 200,
        p_appointment_id: appointmentId,
        p_method: "transfer",
      });
      expect(transfer.error).toBeNull();
      expect(transfer.data).toMatchObject({ payment: { eet: null } });

      const cashId = (cash.data as { payment: { id: string } } | null)?.payment
        .id;
      if (!cashId) throw new Error("Cash payment missing");
      const voided = await client.rpc("void_master_appointment_payment", {
        p_payment_id: cashId,
      });
      expect(voided.error).toBeNull();
      expect(voided.data).toMatchObject({
        payment: { amount: -500, eet: { receiptNumber: "2" } },
      });
      // The early cash payment was never registered, so its cancellation is not.
      const earlyId = (early.data as { payment: { id: string } } | null)
        ?.payment.id;
      if (!earlyId) throw new Error("Early payment missing");
      const earlyVoid = await client.rpc("void_master_appointment_payment", {
        p_payment_id: earlyId,
      });
      expect(earlyVoid.data).toMatchObject({ payment: { eet: null } });

      const directRead = await client
        .from("eet_messages")
        .select("id")
        .eq("workspace_id", workspaceId);
      expect(directRead.data ?? []).toEqual([]);

      // Worker cycle: claim, prepare with certificate, retry, then confirm.
      const claimed = await admin.rpc("claim_eet_messages", {
        p_batch_size: 100,
      });
      expect(claimed.error).toBeNull();
      const mine = await admin
        .from("eet_messages")
        .select("id, amount, receipt_number")
        .eq("workspace_id", workspaceId)
        .order("receipt_number");
      expect(mine.data?.map((row) => Number(row.amount))).toEqual([500, -500]);
      const saleId = mine.data?.[0]?.id;
      if (!saleId) throw new Error("Sale message missing");
      const attempt =
        claimed.data?.find((row) => row.id === saleId)?.attempts ?? 0;
      expect(attempt).toBe(1);

      const prepared = await admin.rpc("prepare_eet_message", {
        p_id: saleId,
      });
      expect(prepared.data).toMatchObject({
        amount: 500,
        certificate: { p12: "second", password: "secret" },
        eic: "CZ00000019",
        environment: "playground",
        firstSent: true,
        receiptNumber: "1",
        unitId: 141,
      });

      const firstUuid = randomUUID();
      expect(
        (
          await admin.rpc("finish_eet_message", {
            p_attempt: attempt,
            p_error_code: -1,
            p_error_message: "Docasna chyba",
            p_id: saleId,
            p_message_uuid: firstUuid,
            p_outcome: "retry",
          })
        ).error,
      ).toBeNull();
      const retried = await admin
        .from("eet_messages")
        .select("status, available_at, first_sent_at, error_code")
        .eq("id", saleId)
        .single();
      expect(retried.data).toMatchObject({ error_code: -1, status: "pending" });
      expect(retried.data?.first_sent_at).not.toBeNull();
      expect(
        new Date(retried.data?.available_at ?? 0).getTime(),
      ).toBeGreaterThan(Date.now());

      await admin
        .from("eet_messages")
        .update({ available_at: new Date(Date.now() - 1000).toISOString() })
        .eq("id", saleId);
      const reclaimed = await admin.rpc("claim_eet_messages", {
        p_batch_size: 100,
      });
      const secondAttempt =
        reclaimed.data?.find((row) => row.id === saleId)?.attempts ?? 0;
      expect(secondAttempt).toBe(2);
      expect(
        (await admin.rpc("prepare_eet_message", { p_id: saleId })).data,
      ).toMatchObject({ firstSent: false });

      // A stale worker cannot overwrite the newer attempt.
      await admin.rpc("finish_eet_message", {
        p_attempt: 1,
        p_id: saleId,
        p_message_uuid: randomUUID(),
        p_outcome: "rejected",
      });
      await admin.rpc("finish_eet_message", {
        p_attempt: secondAttempt,
        p_id: saleId,
        p_message_uuid: randomUUID(),
        p_outcome: "confirmed",
        p_pok: "12db16c3-fbf8-46f3-a8fc-986a62bc5a5d-ff",
        p_warnings: [{ code: 6, message: "format" }],
      });
      const listed = await client.rpc("list_master_appointment_payments", {
        p_appointment_id: appointmentId,
      });
      expect(listed.data).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            amount: 500,
            eet: expect.objectContaining({
              pok: "12db16c3-fbf8-46f3-a8fc-986a62bc5a5d-ff",
              status: "confirmed",
            }),
          }),
        ]),
      );

      const workerTokenForUser = await client.rpc("verify_eet_worker_token", {
        p_token: "x".repeat(40),
      });
      expect(workerTokenForUser.error?.code).toBe("42501");
      const claimForUser = await client.rpc("claim_eet_messages", {
        p_batch_size: 1,
      });
      expect(claimForUser.error?.code).toBe("42501");

      await admin.from("workspaces").delete().eq("id", workspaceId);
      await admin.auth.admin.deleteUser(owner.user.id);
    },
  );
});
