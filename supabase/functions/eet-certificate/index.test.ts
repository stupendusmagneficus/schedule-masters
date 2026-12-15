import { assertEquals } from "jsr:@std/assert@1";
import {
  playgroundCertificateBase64,
  playgroundCertificatePassword,
} from "../_shared/eet/playgroundFixtures.test-data.ts";
import { createHandler, parseUploadBody } from "./index.ts";

const workspaceId = "11111111-1111-4111-8111-111111111111";

function setup(settings: unknown, settingsStatus = 200) {
  const stored: Record<string, unknown>[] = [];
  const handler = createHandler({
    env: new Map([
      ["SUPABASE_URL", "https://db.test"],
      ["SUPABASE_ANON_KEY", "anon"],
      ["SUPABASE_SERVICE_ROLE_KEY", "service"],
    ]),
    fetcher: async (input, init) => {
      const url = String(input);
      if (url.endsWith("/rpc/get_master_eet_settings")) {
        return Response.json(settings, { status: settingsStatus });
      }
      if (url.endsWith("/rpc/store_eet_certificate")) {
        stored.push(JSON.parse(String(init?.body)));
        return new Response(null, { status: 204 });
      }
      return new Response(null, { status: 404 });
    },
    now: () => new Date("2026-12-20T00:00:00Z"),
  });
  const upload = (password: string) =>
    handler(
      new Request("https://fn.test/eet-certificate", {
        body: JSON.stringify({
          p12: playgroundCertificateBase64,
          password,
          workspaceId,
        }),
        headers: { authorization: "Bearer user-jwt" },
        method: "POST",
      }),
    );
  return { stored, upload };
}

Deno.test("stores an opened certificate and reports its EIČ", async () => {
  const { stored, upload } = setup({ eic: "CZ00000019" });
  const response = await upload(playgroundCertificatePassword);
  assertEquals(response.status, 200);
  const body = await response.json();
  assertEquals(body.eic, "CZ00000019");
  assertEquals(body.eicMatches, true);
  assertEquals(stored.length, 1);
  assertEquals(stored[0].p_workspace_id, workspaceId);
  assertEquals(stored[0].p_certificate_eic, "CZ00000019");
});

Deno.test("a wrong password stores nothing", async () => {
  const { stored, upload } = setup({ eic: "CZ00000019" });
  const response = await upload("wrong");
  assertEquals(response.status, 422);
  assertEquals((await response.json()).error, "wrong_file_or_password");
  assertEquals(stored.length, 0);
});

Deno.test("needs the master's workspace and saved settings", async () => {
  const outsider = setup(null, 403);
  assertEquals(
    (await outsider.upload(playgroundCertificatePassword)).status,
    403,
  );
  const noSettings = setup(null);
  assertEquals(
    (await noSettings.upload(playgroundCertificatePassword)).status,
    409,
  );
});

Deno.test("rejects malformed uploads", () => {
  assertEquals(parseUploadBody({ workspaceId, p12: "", password: "x" }), null);
  assertEquals(
    parseUploadBody({ workspaceId: "nope", p12: "a", password: "x" }),
    null,
  );
});
