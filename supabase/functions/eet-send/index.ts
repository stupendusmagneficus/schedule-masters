// Sends queued sales to EET 2.0 and records the confirmation code (POK).
// Called every minute by the database scheduler with a Vault-only token.
import {
  type OpenedEetCertificate,
  openEetCertificate,
} from "../_shared/eet/eetCertificate.ts";
import { sendEetEnvelope } from "../_shared/eet/eetClient.ts";
import {
  buildSignedEetRequest,
  eetEndpoints,
  validateEetSale,
} from "../_shared/eet/eetMessage.ts";
import { toEetOutcome } from "./outcome.ts";

const claimBatchSize = 20;

type Environment = { get(name: string): string | undefined };

type Dependencies = {
  readonly env: Environment;
  readonly fetcher?: typeof fetch;
  readonly eetFetcher?: typeof fetch;
  readonly now?: () => Date;
  readonly newUuid?: () => string;
};

type ClaimedMessage = { readonly attempts: number; readonly id: string };

type PreparedMessage = {
  readonly amount: number;
  readonly certificate: { readonly p12: string; readonly password: string };
  readonly eic: string;
  readonly environment: keyof typeof eetEndpoints;
  readonly firstSent: boolean;
  readonly id: string;
  readonly receiptNumber: string;
  readonly registerId: string;
  readonly saleAt: string;
  readonly unitId: number;
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
    status,
  });
}

function constantTimeEqual(left: string, right: string): boolean {
  const encoder = new TextEncoder();
  const a = encoder.encode(left);
  const b = encoder.encode(right);
  let difference = a.length ^ b.length;
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    difference |= (a[index] ?? 0) ^ (b[index] ?? 0);
  }
  return difference === 0;
}

async function callRpc(
  fetcher: typeof fetch,
  supabaseUrl: string,
  serviceRoleKey: string,
  name: string,
  body: Record<string, unknown>,
): Promise<Response> {
  try {
    return await fetcher(`${supabaseUrl}/rest/v1/rpc/${name}`, {
      body: JSON.stringify(body),
      headers: {
        apikey: serviceRoleKey,
        authorization: `Bearer ${serviceRoleKey}`,
        "content-type": "application/json",
      },
      method: "POST",
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}

async function isAuthorized(
  request: Request,
  fetcher: typeof fetch,
  supabaseUrl: string,
  serviceRoleKey: string,
): Promise<boolean> {
  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return false;
  const token = header.slice("Bearer ".length);
  if (token.length === 0 || token.length > 512) return false;
  if (constantTimeEqual(token, serviceRoleKey)) return true;
  const response = await callRpc(
    fetcher,
    supabaseUrl,
    serviceRoleKey,
    "verify_eet_worker_token",
    { p_token: token },
  );
  if (!response.ok) return false;
  try {
    return (await response.json()) === true;
  } catch {
    return false;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parsePrepared(value: unknown): PreparedMessage | null {
  if (!isRecord(value)) return null;
  const certificate = value.certificate;
  if (
    typeof value.id !== "string" ||
    typeof value.amount !== "number" ||
    typeof value.eic !== "string" ||
    (value.environment !== "playground" &&
      value.environment !== "production") ||
    typeof value.firstSent !== "boolean" ||
    typeof value.receiptNumber !== "string" ||
    typeof value.registerId !== "string" ||
    typeof value.saleAt !== "string" ||
    typeof value.unitId !== "number" ||
    !isRecord(certificate) ||
    typeof certificate.p12 !== "string" ||
    typeof certificate.password !== "string"
  ) {
    return null;
  }
  return {
    amount: value.amount,
    certificate: { p12: certificate.p12, password: certificate.password },
    eic: value.eic,
    environment: value.environment,
    firstSent: value.firstSent,
    id: value.id,
    receiptNumber: value.receiptNumber,
    registerId: value.registerId,
    saleAt: value.saleAt,
    unitId: value.unitId,
  };
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function createHandler({
  env,
  fetcher = fetch,
  eetFetcher = fetch,
  now = () => new Date(),
  newUuid = () => crypto.randomUUID(),
}: Dependencies) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== "POST") {
      return jsonResponse({ error: "method_not_allowed" }, 405);
    }
    const supabaseUrl = env.get("SUPABASE_URL");
    const serviceRoleKey = env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: "worker_not_configured" }, 503);
    }
    if (!(await isAuthorized(request, fetcher, supabaseUrl, serviceRoleKey))) {
      return jsonResponse({ error: "unauthorized" }, 401);
    }

    const claimResponse = await callRpc(
      fetcher,
      supabaseUrl,
      serviceRoleKey,
      "claim_eet_messages",
      { p_batch_size: claimBatchSize },
    );
    if (!claimResponse.ok) {
      return jsonResponse({ error: "queue_claim_failed" }, 502);
    }
    const claimed = (await claimResponse.json()) as ClaimedMessage[];
    // One certificate usually signs many messages of a run.
    const certificates = new Map<string, Promise<OpenedEetCertificate>>();
    const counts = { confirmed: 0, rejected: 0, retry: 0 };

    for (const message of claimed) {
      const finish = async (body: Record<string, unknown>) => {
        await callRpc(
          fetcher,
          supabaseUrl,
          serviceRoleKey,
          "finish_eet_message",
          {
            p_attempt: message.attempts,
            p_id: message.id,
            ...body,
          },
        );
      };

      const prepareResponse = await callRpc(
        fetcher,
        supabaseUrl,
        serviceRoleKey,
        "prepare_eet_message",
        { p_id: message.id },
      );
      let prepared: PreparedMessage | null = null;
      if (prepareResponse.ok) {
        try {
          prepared = parsePrepared(await prepareResponse.json());
        } catch {
          prepared = null;
        }
      }
      if (!prepared) {
        // Missing certificate or settings: keep the sale and try again later.
        counts.retry += 1;
        await finish({
          p_error_message: "message_not_ready",
          p_message_uuid: null,
          p_outcome: "retry",
        });
        continue;
      }

      let opened: OpenedEetCertificate;
      try {
        const key = prepared.certificate.p12;
        let pending = certificates.get(key);
        if (!pending) {
          pending = openEetCertificate(
            base64ToBytes(prepared.certificate.p12),
            prepared.certificate.password,
          );
          certificates.set(key, pending);
        }
        opened = await pending;
      } catch {
        counts.retry += 1;
        await finish({
          p_error_message: "certificate_unavailable",
          p_message_uuid: null,
          p_outcome: "retry",
        });
        continue;
      }

      const sale = {
        celkTrzba: prepared.amount,
        datTrzby: new Date(prepared.saleAt),
        eicPopl: prepared.eic,
        idJednotky: prepared.unitId,
        idPokl: prepared.registerId,
        poradCis: prepared.receiptNumber,
      };
      try {
        validateEetSale(sale);
      } catch (error) {
        counts.rejected += 1;
        await finish({
          p_error_message: error instanceof Error ? error.message : "invalid",
          p_message_uuid: null,
          p_outcome: "rejected",
        });
        continue;
      }

      const uuid = newUuid();
      const { envelope } = await buildSignedEetRequest(
        { datOdesl: now(), prvniZaslani: prepared.firstSent, uuidZpravy: uuid },
        sale,
        opened.signer,
      );
      const result = await sendEetEnvelope(
        eetEndpoints[prepared.environment],
        envelope,
        { fetchFn: eetFetcher },
      );
      const outcome = toEetOutcome(result);
      counts[outcome.outcome] += 1;
      await finish({
        p_error_code: outcome.errorCode,
        p_error_message: outcome.errorMessage,
        p_message_uuid: uuid,
        p_outcome: outcome.outcome,
        p_pok: outcome.pok,
        p_warnings: outcome.warnings,
      });
    }

    return jsonResponse({ processed: claimed.length, ...counts });
  };
}

if (import.meta.main) {
  Deno.serve(createHandler({ env: Deno.env }));
}
