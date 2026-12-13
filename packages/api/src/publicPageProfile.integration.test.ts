import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { createSupabaseClient } from "./supabase/client";
import {
  createAuthenticatedTestUser,
  createSupabaseAdminTestClient,
} from "./supabase.integration.helpers";

const url = process.env.SUPABASE_URL;
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const contract = url && publishableKey && serviceRoleKey ? it : it.skip;

contract(
  "stores optional public page details and returns them in the booking context",
  async () => {
    if (!url || !publishableKey || !serviceRoleKey) return;
    const admin = createSupabaseAdminTestClient({ url, serviceRoleKey });
    const anonymous = createSupabaseClient({ url, publishableKey });
    const workspaceId = randomUUID();
    const slug = `profile-${randomUUID()}`;
    const owner = await createAuthenticatedTestUser({
      admin,
      url,
      publishableKey,
      email: `${slug}@example.test`,
      password: `Test-${slug}!`,
    });
    const outsider = await createAuthenticatedTestUser({
      admin,
      url,
      publishableKey,
      email: `outsider-${slug}@example.test`,
      password: `Test-${slug}!`,
    });
    try {
      await admin.from("workspaces").insert({
        id: workspaceId,
        name: "Anna Nails",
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

      // Unset by default, and the context still loads for anonymous visitors.
      const before = await anonymous.rpc("get_public_booking_context", {
        p_slug: slug,
      });
      expect(before.error).toBeNull();
      expect(before.data).toMatchObject({
        workspace: {
          about: null,
          address: null,
          cancellationPolicy: null,
          instagram: null,
          name: "Anna Nails",
        },
      });

      const save = (
        client: typeof owner.client,
        values: Record<string, string | undefined>,
      ) =>
        client.rpc("update_master_public_profile", {
          p_workspace_id: workspaceId,
          ...values,
        });

      const saved = await save(owner.client, {
        p_about: "  Nails since 2015.\r\nGel and classic.  ",
        p_address: " Vodičkova 12, Praha 1 ",
        p_cancellation_policy: "Free cancellation up to 24 hours before.",
        p_instagram_handle: "@Anna.Nails_",
      });
      expect(saved.error).toBeNull();
      expect(saved.data).toEqual({
        about: "Nails since 2015.\nGel and classic.",
        address: "Vodičkova 12, Praha 1",
        cancellationPolicy: "Free cancellation up to 24 hours before.",
        instagram: "anna.nails_",
      });
      const context = await anonymous.rpc("get_public_booking_context", {
        p_slug: slug,
      });
      expect(context.data).toMatchObject({
        workspace: {
          about: "Nails since 2015.\nGel and classic.",
          address: "Vodičkova 12, Praha 1",
          cancellationPolicy: "Free cancellation up to 24 hours before.",
          instagram: "anna.nails_",
        },
      });

      // A pasted profile link is reduced to the bare handle.
      const fromUrl = await save(owner.client, {
        p_instagram_handle: "https://www.instagram.com/Anna.Nails/?hl=en",
      });
      expect(fromUrl.error).toBeNull();
      expect(fromUrl.data).toMatchObject({ instagram: "anna.nails" });
      expect(
        (await save(owner.client, { p_instagram_handle: "@Anna.Nails_" }))
          .error,
      ).toBeNull();

      // Invalid values are rejected and leave the stored profile unchanged.
      for (const values of [
        { p_address: "Line one\nLine two" },
        { p_address: "x".repeat(201) },
        { p_about: "x".repeat(301) },
        { p_cancellation_policy: "x".repeat(301) },
        { p_instagram_handle: "not a handle" },
        { p_instagram_handle: ".leading.dot" },
        { p_instagram_handle: "x".repeat(31) },
        { p_about: "bad\u0007char" },
      ]) {
        expect(
          (await save(owner.client, values)).error,
          JSON.stringify(values),
        ).not.toBeNull();
      }
      const unchanged = await anonymous.rpc("get_public_booking_context", {
        p_slug: slug,
      });
      expect(unchanged.data).toMatchObject({
        workspace: { instagram: "anna.nails_" },
      });

      // Only the workspace owner may edit it; the fields can be cleared.
      expect(
        (await save(outsider.client, { p_about: "Hijack" })).error,
      ).not.toBeNull();
      expect(
        (
          await anonymous.rpc("update_master_public_profile", {
            p_about: "Anonymous",
            p_workspace_id: workspaceId,
          })
        ).error,
      ).not.toBeNull();
      expect((await save(owner.client, {})).error).toBeNull();
      const cleared = await anonymous.rpc("get_public_booking_context", {
        p_slug: slug,
      });
      expect(cleared.data).toMatchObject({
        workspace: { about: null, address: null, instagram: null },
      });
    } finally {
      await admin.from("workspaces").delete().eq("id", workspaceId);
      await admin.auth.admin.deleteUser(owner.user.id);
      await admin.auth.admin.deleteUser(outsider.user.id);
    }
  },
);
