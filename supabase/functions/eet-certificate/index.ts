// Stores a master's EET cash-register certificate (.p12 from "Správa
// pokladních certifikátů"). The file is opened here first, so a wrong file or
// password is reported at once, and only then encrypted into Vault.
import { openEetCertificate } from "../_shared/eet/eetCertificate.ts";

type Environment = { get(name: string): string | undefined };

type Dependencies = {
  readonly env: Environment;
  readonly fetcher?: typeof fetch;
  readonly now?: () => Date;
};

/** A real .p12 from CA EET is a few kilobytes; refuse anything far larger. */
const maxCertificateBase64Length = 64 * 1024;

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    headers: {
      "access-control-allow-origin": "*",
      "content-type": "application/json",
    },
    status,
  });
}

function base64ToBytes(base64: string): Uint8Array | null {
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

type UploadBody = {
  readonly workspaceId: string;
  readonly p12: string;
  readonly password: string;
};

export function parseUploadBody(value: unknown): UploadBody | null {
  if (typeof value !== "object" || value === null) return null;
  const { workspaceId, p12, password } = value as Record<string, unknown>;
  if (
    typeof workspaceId !== "string" ||
    !/^[0-9a-f-]{36}$/iu.test(workspaceId) ||
    typeof p12 !== "string" ||
    p12.length === 0 ||
    p12.length > maxCertificateBase64Length ||
    typeof password !== "string" ||
    password.length > 200
  ) {
    return null;
  }
  return { p12, password, workspaceId };
}

export function createHandler({
  env,
  fetcher = fetch,
  now = () => new Date(),
}: Dependencies) {
  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "access-control-allow-headers":
            "authorization, apikey, content-type, x-client-info",
          "access-control-allow-methods": "POST, OPTIONS",
          "access-control-allow-origin": "*",
        },
      });
    }
    if (request.method !== "POST") {
      return jsonResponse({ error: "method_not_allowed" }, 405);
    }
    const supabaseUrl = env.get("SUPABASE_URL");
    const anonKey = env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = env.get("SUPABASE_SERVICE_ROLE_KEY");
    const authorization = request.headers.get("authorization");
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return jsonResponse({ error: "not_configured" }, 503);
    }
    if (!authorization?.startsWith("Bearer ")) {
      return jsonResponse({ error: "unauthorized" }, 401);
    }

    let body: UploadBody | null = null;
    try {
      body = parseUploadBody(await request.json());
    } catch {
      body = null;
    }
    if (!body) return jsonResponse({ error: "invalid_request" }, 400);

    // The master's own session proves membership; settings must exist first.
    const settingsResponse = await fetcher(
      `${supabaseUrl}/rest/v1/rpc/get_master_eet_settings`,
      {
        body: JSON.stringify({ p_workspace_id: body.workspaceId }),
        headers: {
          apikey: anonKey,
          authorization,
          "content-type": "application/json",
        },
        method: "POST",
      },
    );
    if (!settingsResponse.ok) {
      return jsonResponse({ error: "forbidden" }, 403);
    }
    const settings = (await settingsResponse.json()) as {
      eic?: unknown;
    } | null;
    if (!settings) return jsonResponse({ error: "settings_required" }, 409);

    const bytes = base64ToBytes(body.p12);
    if (!bytes) return jsonResponse({ error: "invalid_request" }, 400);
    let info: Awaited<ReturnType<typeof openEetCertificate>>["info"];
    try {
      info = (await openEetCertificate(bytes, body.password)).info;
    } catch {
      return jsonResponse({ error: "wrong_file_or_password" }, 422);
    }
    if (info.notAfter.getTime() <= now().getTime()) {
      return jsonResponse({ error: "certificate_expired" }, 422);
    }

    const storeResponse = await fetcher(
      `${supabaseUrl}/rest/v1/rpc/store_eet_certificate`,
      {
        body: JSON.stringify({
          p_certificate: { p12: body.p12, password: body.password },
          p_certificate_eic: info.eic,
          p_not_after: info.notAfter.toISOString(),
          p_workspace_id: body.workspaceId,
        }),
        headers: {
          apikey: serviceRoleKey,
          authorization: `Bearer ${serviceRoleKey}`,
          "content-type": "application/json",
        },
        method: "POST",
      },
    );
    if (!storeResponse.ok) {
      return jsonResponse({ error: "store_failed" }, 502);
    }
    return jsonResponse({
      eic: info.eic,
      eicMatches: info.eic === settings.eic,
      notAfter: info.notAfter.toISOString(),
    });
  };
}

if (import.meta.main) {
  Deno.serve(createHandler({ env: Deno.env }));
}
