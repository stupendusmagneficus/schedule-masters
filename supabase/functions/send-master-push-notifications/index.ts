import { chunk, parseExpoTickets } from "./expoTickets.ts";
import {
  createPushContent,
  type PushEvent,
  type PushLocale,
  pushEvents,
  pushLocales,
} from "./pushContent.ts";

const expoPushUrl = "https://exp.host/--/api/v2/push/send";
const expoBatchSize = 100;
const claimBatchSize = 50;

type ClaimedJob = { readonly attempts: number; readonly id: string };

type PreparedPush = {
  readonly appointmentId: string | null;
  readonly badge: number;
  readonly confirmedCount: number;
  readonly firstStartsAt: string | null;
  readonly localDate: string | null;
  readonly oldestDate: string | null;
  readonly pendingCount: number;
  readonly unclosedCount: number;
  readonly customerName: string | null;
  readonly event: PushEvent;
  readonly locale: PushLocale;
  readonly serviceName: string | null;
  readonly startsAt: string;
  readonly timezone: string;
  readonly tokens: string[];
  readonly workspaceId: string;
};

type Environment = { get(name: string): string | undefined };

type Dependencies = {
  readonly env: Environment;
  readonly fetcher?: typeof fetch;
};

type SendOutcome = {
  readonly errorCode: string | null;
  readonly invalidTokens: string[];
  readonly okCount: number;
  readonly retryable: boolean;
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
    status,
  });
}

function isLocalDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/u.test(value);
}

/**
 * The reminder about past unclosed visits is a "close the day" push for the
 * app: installed builds already open the day in `date` for that type.
 */
function pushData(prepared: PreparedPush): Record<string, string> {
  if (prepared.event === "unclosed_reminder") {
    return {
      date: prepared.oldestDate ?? prepared.localDate ?? "",
      reminder: "unclosed_reminder",
      type: "close_day",
      workspaceId: prepared.workspaceId,
    };
  }
  return {
    // Day pushes carry the local date (YYYY-MM-DD) the app opens on tap.
    ...(prepared.appointmentId
      ? { appointmentId: prepared.appointmentId }
      : {}),
    ...(prepared.localDate ? { date: prepared.localDate } : {}),
    type: prepared.event,
    workspaceId: prepared.workspaceId,
  };
}

function parsePrepared(value: unknown): PreparedPush | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Record<string, unknown>;
  const isDayEvent =
    data.event === "morning_summary" ||
    data.event === "close_day" ||
    data.event === "unclosed_reminder";
  if (
    (!isDayEvent && typeof data.appointmentId !== "string") ||
    (isDayEvent &&
      (typeof data.localDate !== "string" || !isLocalDate(data.localDate))) ||
    typeof data.workspaceId !== "string" ||
    (!isDayEvent && typeof data.startsAt !== "string") ||
    typeof data.timezone !== "string" ||
    !pushEvents.includes(data.event as PushEvent) ||
    !pushLocales.includes(data.locale as PushLocale) ||
    !Array.isArray(data.tokens) ||
    data.tokens.length === 0 ||
    !data.tokens.every((token) => typeof token === "string")
  ) {
    return null;
  }
  const count = (value: unknown) =>
    typeof value === "number" && value >= 0 ? Math.floor(value) : 0;
  return {
    appointmentId:
      typeof data.appointmentId === "string" ? data.appointmentId : null,
    confirmedCount: count(data.confirmedCount),
    firstStartsAt:
      typeof data.firstStartsAt === "string" ? data.firstStartsAt : null,
    localDate: typeof data.localDate === "string" ? data.localDate : null,
    oldestDate:
      typeof data.oldestDate === "string" && isLocalDate(data.oldestDate)
        ? data.oldestDate
        : null,
    pendingCount: count(data.pendingCount),
    unclosedCount: count(data.unclosedCount),
    badge:
      typeof data.badge === "number" && data.badge >= 0
        ? Math.floor(data.badge)
        : 0,
    customerName:
      typeof data.customerName === "string" ? data.customerName : null,
    event: data.event as PushEvent,
    locale: data.locale as PushLocale,
    serviceName: typeof data.serviceName === "string" ? data.serviceName : null,
    startsAt: typeof data.startsAt === "string" ? data.startsAt : "",
    timezone: data.timezone,
    tokens: data.tokens as string[],
    workspaceId: data.workspaceId,
  };
}

async function sendToExpo(
  fetcher: typeof fetch,
  accessToken: string | undefined,
  prepared: PreparedPush,
): Promise<SendOutcome> {
  const content = createPushContent(prepared);
  const headers: Record<string, string> = {
    accept: "application/json",
    "content-type": "application/json",
  };
  if (accessToken) headers.authorization = `Bearer ${accessToken}`;

  let okCount = 0;
  let retryable = false;
  let rejected = false;
  const invalidTokens: string[] = [];

  for (const tokens of chunk(prepared.tokens, expoBatchSize)) {
    const messages = tokens.map((to) => ({
      badge: prepared.badge,
      body: content.body,
      data: pushData(prepared),
      priority: "high",
      sound: "default",
      title: content.title,
      to,
    }));
    try {
      const response = await fetcher(expoPushUrl, {
        body: JSON.stringify(messages),
        headers,
        method: "POST",
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) {
        if (response.status === 429 || response.status >= 500) retryable = true;
        else rejected = true;
        continue;
      }
      const summary = parseExpoTickets(await response.json(), tokens);
      if (!summary) {
        retryable = true;
        continue;
      }
      okCount += summary.okCount;
      invalidTokens.push(...summary.invalidTokens);
      if (summary.retryableCount > 0) retryable = true;
      if (summary.rejectedCount > 0) rejected = true;
    } catch {
      retryable = true;
    }
  }

  if (okCount > 0) {
    return { errorCode: null, invalidTokens, okCount, retryable: false };
  }
  if (retryable) {
    return {
      errorCode: "provider_unavailable",
      invalidTokens,
      okCount,
      retryable: true,
    };
  }
  return {
    errorCode:
      !rejected && invalidTokens.length > 0
        ? "device_not_registered"
        : "provider_rejected",
    invalidTokens,
    okCount,
    retryable: false,
  };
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

/**
 * Accepts the service-role key (manual runs) or the database scheduler's
 * worker token, which lives only in Vault and is checked by an RPC. The
 * function is deployed without gateway JWT verification, so this is the gate.
 */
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
    "verify_master_push_worker_token",
    { p_token: token },
  );
  if (!response.ok) return false;
  try {
    return (await response.json()) === true;
  } catch {
    return false;
  }
}

export function createHandler({ env, fetcher = fetch }: Dependencies) {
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
    if (env.get("MASTER_PUSH_ENABLED") !== "true") {
      return jsonResponse({ configured: false, processed: 0 });
    }
    const accessToken = env.get("EXPO_ACCESS_TOKEN")?.trim() || undefined;

    const claimResponse = await callRpc(
      fetcher,
      supabaseUrl,
      serviceRoleKey,
      "claim_master_push_jobs",
      { p_batch_size: claimBatchSize },
    );
    if (!claimResponse.ok) {
      return jsonResponse({ error: "queue_claim_failed" }, 502);
    }
    const jobs = (await claimResponse.json()) as ClaimedJob[];
    let sent = 0;
    let failed = 0;
    let retrying = 0;
    let skipped = 0;

    for (const job of jobs) {
      const attempt = job.attempts ?? 1;
      const finish = (body: Record<string, unknown>) =>
        callRpc(fetcher, supabaseUrl, serviceRoleKey, "finish_master_push", {
          p_attempt: attempt,
          p_id: job.id,
          ...body,
        });

      const prepareResponse = await callRpc(
        fetcher,
        supabaseUrl,
        serviceRoleKey,
        "prepare_master_push",
        { p_attempt: attempt, p_id: job.id },
      );
      let prepared: PreparedPush | null = null;
      let deliver = false;
      if (prepareResponse.ok) {
        try {
          const value = await prepareResponse.json();
          deliver = (value as { deliver?: unknown } | null)?.deliver === true;
          prepared = deliver ? parsePrepared(value) : null;
        } catch {
          prepared = null;
        }
      }
      if (prepareResponse.ok && !deliver) {
        // The database already settled it as superseded or no_devices.
        skipped += 1;
        continue;
      }
      if (!prepared) {
        const response = await finish({
          p_error: "invalid_response",
          p_retryable: true,
          p_success: false,
        });
        if (response.ok) retrying += 1;
        else failed += 1;
        continue;
      }

      const outcome = await sendToExpo(fetcher, accessToken, prepared);
      const finishResponse = await finish({
        p_error: outcome.errorCode,
        p_invalid_tokens: outcome.invalidTokens,
        p_retryable: outcome.retryable,
        p_success: outcome.okCount > 0,
        p_ticket_count: outcome.okCount,
      });
      if (!finishResponse.ok) {
        failed += 1;
        continue;
      }
      let status = "";
      try {
        status = String(await finishResponse.json());
      } catch {
        status = "";
      }
      if (status === "sent") sent += 1;
      else if (status === "pending") retrying += 1;
      else failed += 1;
    }

    return jsonResponse({
      failed,
      processed: jobs.length,
      retrying,
      sent,
      skipped,
    });
  };
}

async function callRpc(
  fetcher: typeof fetch,
  supabaseUrl: string,
  serviceRoleKey: string,
  name: string,
  body: Record<string, unknown>,
) {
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

if (import.meta.main) {
  Deno.serve(createHandler({ env: Deno.env }));
}
