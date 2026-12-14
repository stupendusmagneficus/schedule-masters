import assert from "node:assert/strict";
import { createHandler } from "./index.ts";

const baseEnvironment = {
  MASTER_PUSH_ENABLED: "true",
  SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key",
  SUPABASE_URL: "https://supabase.example.test",
};

function environment(values: Record<string, string | undefined>) {
  return { get: (name: string) => values[name] };
}

function authorizedRequest() {
  return new Request(
    "https://edge.example.test/send-master-push-notifications",
    {
      headers: { authorization: "Bearer test-service-role-key" },
      method: "POST",
    },
  );
}

type Call = {
  readonly body: unknown;
  readonly init?: RequestInit;
  readonly url: string;
};

function prepared(tokens: string[], overrides: Record<string, unknown> = {}) {
  return {
    appointmentId: "appointment-1",
    badge: 3,
    customerName: "Anna",
    deliver: true,
    event: "new_request",
    locale: "cz",
    serviceName: "Střih",
    startsAt: "2026-12-11T13:00:00Z",
    timezone: "Europe/Prague",
    tokens,
    workspaceId: "workspace-1",
    ...overrides,
  };
}

/** Fake backend: one claimed job, a prepared payload, and a scripted Expo reply. */
function scenario({
  expo,
  prepare = prepared(["ExponentPushToken[aaaaaaaaaa]"]),
}: {
  expo: (messages: { to: string }[]) => Response | Promise<Response>;
  prepare?: unknown;
}) {
  const calls: Call[] = [];
  const fetcher = async (input: Request | URL | string, init?: RequestInit) => {
    const url = String(input);
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ body, init, url });
    if (url.endsWith("/rpc/claim_master_push_jobs")) {
      return Response.json([{ attempts: 2, id: "job-1" }]);
    }
    if (url.endsWith("/rpc/prepare_master_push")) return Response.json(prepare);
    if (url.endsWith("/rpc/finish_master_push")) {
      const { p_success, p_retryable } = body;
      return Response.json(
        p_success ? "sent" : p_retryable ? "pending" : "failed",
      );
    }
    if (url === "https://exp.host/--/api/v2/push/send") return await expo(body);
    throw new Error(`unexpected call ${url}`);
  };
  const finishBody = () =>
    calls.find((call) => call.url.endsWith("/rpc/finish_master_push"))?.body as
      | Record<string, unknown>
      | undefined;
  const expoCalls = () =>
    calls.filter((call) => call.url === "https://exp.host/--/api/v2/push/send");
  return { calls, expoCalls, fetcher: fetcher as typeof fetch, finishBody };
}

Deno.test("refuses calls without the service role bearer token", async () => {
  const handler = createHandler({ env: environment(baseEnvironment) });
  const response = await handler(
    new Request("https://edge.example.test/send-master-push-notifications", {
      method: "POST",
    }),
  );
  assert.equal(response.status, 401);
});

const workerToken = "w".repeat(48);

function bearerRequest(token: string) {
  return new Request(
    "https://edge.example.test/send-master-push-notifications",
    { headers: { authorization: `Bearer ${token}` }, method: "POST" },
  );
}

function tokenCheckFetcher(expected: string) {
  const checked: unknown[] = [];
  const fetcher = async (input: Request | URL | string, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith("/rpc/verify_master_push_worker_token")) {
      const body = JSON.parse(String(init?.body));
      checked.push(body);
      return Response.json(body.p_token === expected);
    }
    throw new Error(`unexpected call ${url}`);
  };
  return { checked, fetcher: fetcher as typeof fetch };
}

Deno.test("accepts the scheduler's worker token after the database confirms it", async () => {
  const { checked, fetcher } = tokenCheckFetcher(workerToken);
  const response = await createHandler({
    env: environment({ ...baseEnvironment, MASTER_PUSH_ENABLED: "false" }),
    fetcher,
  })(bearerRequest(workerToken));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { configured: false, processed: 0 });
  assert.deepEqual(checked, [{ p_token: workerToken }]);
});

Deno.test("refuses a token the database does not confirm", async () => {
  const { fetcher } = tokenCheckFetcher(workerToken);
  const response = await createHandler({
    env: environment(baseEnvironment),
    fetcher,
  })(bearerRequest(`${workerToken.slice(0, -1)}x`));
  assert.equal(response.status, 401);
});

Deno.test("refuses when the token check itself fails", async () => {
  const fetcher = (async () =>
    new Response(null, { status: 500 })) as typeof fetch;
  const response = await createHandler({
    env: environment(baseEnvironment),
    fetcher,
  })(bearerRequest(workerToken));
  assert.equal(response.status, 401);
});

Deno.test("leaves jobs pending when push delivery is disabled", async () => {
  const { calls, fetcher } = scenario({ expo: () => Response.json({}) });
  const handler = createHandler({
    env: environment({ ...baseEnvironment, MASTER_PUSH_ENABLED: undefined }),
    fetcher,
  });
  const response = await handler(authorizedRequest());
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { configured: false, processed: 0 });
  assert.equal(calls.length, 0);
});

Deno.test("sends a high priority push and finishes the job as sent", async () => {
  const { expoCalls, fetcher, finishBody } = scenario({
    expo: () => Response.json({ data: [{ status: "ok", id: "ticket-1" }] }),
  });
  const handler = createHandler({
    env: environment({ ...baseEnvironment, EXPO_ACCESS_TOKEN: "expo-secret" }),
    fetcher,
  });

  const response = await handler(authorizedRequest());

  assert.deepEqual(await response.json(), {
    failed: 0,
    processed: 1,
    retrying: 0,
    sent: 1,
    skipped: 0,
  });
  const [call] = expoCalls();
  const headers = call.init?.headers as Record<string, string>;
  assert.equal(headers.authorization, "Bearer expo-secret");
  assert.deepEqual(call.body, [
    {
      badge: 3,
      body: "Anna · Střih · pá 11.12, 14:00",
      data: {
        appointmentId: "appointment-1",
        type: "new_request",
        workspaceId: "workspace-1",
      },
      priority: "high",
      sound: "default",
      title: "Nová žádost o rezervaci",
      to: "ExponentPushToken[aaaaaaaaaa]",
    },
  ]);
  assert.deepEqual(finishBody(), {
    p_attempt: 2,
    p_error: null,
    p_id: "job-1",
    p_invalid_tokens: [],
    p_retryable: false,
    p_success: true,
    p_ticket_count: 1,
  });
});

Deno.test("omits the Expo authorization header without an access token", async () => {
  const { expoCalls, fetcher } = scenario({
    expo: () => Response.json({ data: [{ status: "ok", id: "t" }] }),
  });
  await createHandler({ env: environment(baseEnvironment), fetcher })(
    authorizedRequest(),
  );
  const headers = expoCalls()[0].init?.headers as Record<string, string>;
  assert.equal(headers.authorization, undefined);
});

Deno.test("passes DeviceNotRegistered tokens to finish and still succeeds on any ok ticket", async () => {
  const tokens = [
    "ExponentPushToken[aaaaaaaaaa]",
    "ExponentPushToken[bbbbbbbbbb]",
  ];
  const { fetcher, finishBody } = scenario({
    prepare: prepared(tokens),
    expo: () =>
      Response.json({
        data: [
          { status: "ok", id: "t1" },
          { status: "error", details: { error: "DeviceNotRegistered" } },
        ],
      }),
  });
  await createHandler({ env: environment(baseEnvironment), fetcher })(
    authorizedRequest(),
  );
  const body = finishBody();
  assert.equal(body?.p_success, true);
  assert.deepEqual(body?.p_invalid_tokens, [tokens[1]]);
});

Deno.test("fails permanently when every token is unregistered", async () => {
  const { fetcher, finishBody } = scenario({
    expo: () =>
      Response.json({
        data: [{ status: "error", details: { error: "DeviceNotRegistered" } }],
      }),
  });
  const response = await createHandler({
    env: environment(baseEnvironment),
    fetcher,
  })(authorizedRequest());
  const body = finishBody();
  assert.equal(body?.p_success, false);
  assert.equal(body?.p_retryable, false);
  assert.equal(body?.p_error, "device_not_registered");
  assert.deepEqual(body?.p_invalid_tokens, ["ExponentPushToken[aaaaaaaaaa]"]);
  assert.equal((await response.json()).failed, 1);
});

for (const status of [429, 500, 503]) {
  Deno.test(`retries when Expo answers HTTP ${status}`, async () => {
    const { fetcher, finishBody } = scenario({
      expo: () => new Response("busy", { status }),
    });
    const response = await createHandler({
      env: environment(baseEnvironment),
      fetcher,
    })(authorizedRequest());
    const body = finishBody();
    assert.equal(body?.p_success, false);
    assert.equal(body?.p_retryable, true);
    assert.equal(body?.p_error, "provider_unavailable");
    assert.equal((await response.json()).retrying, 1);
  });
}

Deno.test("retries when the network fails", async () => {
  const { fetcher, finishBody } = scenario({
    expo: () => {
      throw new TypeError("network down");
    },
  });
  await createHandler({ env: environment(baseEnvironment), fetcher })(
    authorizedRequest(),
  );
  assert.equal(finishBody()?.p_retryable, true);
});

Deno.test("does not retry a permanent Expo rejection", async () => {
  const { fetcher, finishBody } = scenario({
    expo: () => new Response("bad", { status: 400 }),
  });
  await createHandler({ env: environment(baseEnvironment), fetcher })(
    authorizedRequest(),
  );
  const body = finishBody();
  assert.equal(body?.p_retryable, false);
  assert.equal(body?.p_error, "provider_rejected");
});

Deno.test("does nothing more when the job has no devices or is superseded", async () => {
  const { calls, expoCalls, fetcher } = scenario({
    prepare: { deliver: false },
    expo: () => Response.json({}),
  });
  const response = await createHandler({
    env: environment(baseEnvironment),
    fetcher,
  })(authorizedRequest());
  assert.equal(expoCalls().length, 0);
  assert.equal(
    calls.some((call) => call.url.endsWith("/rpc/finish_master_push")),
    false,
  );
  assert.equal((await response.json()).skipped, 1);
});

Deno.test("retries when the prepared payload is malformed", async () => {
  const { expoCalls, fetcher, finishBody } = scenario({
    prepare: { deliver: true, tokens: [] },
    expo: () => Response.json({}),
  });
  await createHandler({ env: environment(baseEnvironment), fetcher })(
    authorizedRequest(),
  );
  assert.equal(expoCalls().length, 0);
  assert.equal(finishBody()?.p_retryable, true);
  assert.equal(finishBody()?.p_error, "invalid_response");
});

Deno.test("sends at most 100 messages per Expo request", async () => {
  const tokens = Array.from(
    { length: 250 },
    (_, index) => `ExponentPushToken[${String(index).padStart(10, "0")}]`,
  );
  const { expoCalls, fetcher, finishBody } = scenario({
    prepare: prepared(tokens),
    expo: (messages) =>
      Response.json({ data: messages.map(() => ({ status: "ok", id: "t" })) }),
  });
  await createHandler({ env: environment(baseEnvironment), fetcher })(
    authorizedRequest(),
  );
  assert.deepEqual(
    expoCalls().map((call) => (call.body as unknown[]).length),
    [100, 100, 50],
  );
  assert.equal(finishBody()?.p_ticket_count, 250);
});

Deno.test("reports a failed claim", async () => {
  const handler = createHandler({
    env: environment(baseEnvironment),
    fetcher: (async () =>
      new Response("boom", { status: 500 })) as typeof fetch,
  });
  const response = await handler(authorizedRequest());
  assert.equal(response.status, 502);
});

Deno.test("sends a day push with the local date, a type and no client data", async () => {
  const day = scenario({
    expo: () => Response.json({ data: [{ id: "t1", status: "ok" }] }),
    prepare: {
      badge: 0,
      confirmedCount: 4,
      deliver: true,
      event: "morning_summary",
      firstStartsAt: "2026-12-14T08:00:00Z",
      localDate: "2026-12-14",
      locale: "ru",
      pendingCount: 0,
      timezone: "Europe/Prague",
      tokens: ["ExponentPushToken[aaaaaaaaaa]"],
      workspaceId: "workspace-1",
    },
  });
  const response = await createHandler({
    env: environment(baseEnvironment),
    fetcher: day.fetcher,
  })(authorizedRequest());
  assert.equal(response.status, 200);
  const [message] = day.expoCalls()[0].body as {
    body: string;
    data: Record<string, unknown>;
    title: string;
  }[];
  assert.equal(message.title, "Утренняя сводка");
  assert.equal(message.body, "Сегодня 4 записи · первая в 9:00");
  assert.deepEqual(message.data, {
    date: "2026-12-14",
    type: "morning_summary",
    workspaceId: "workspace-1",
  });
  assert.equal(day.finishBody()?.p_success, true);
});

Deno.test("sends the unclosed reminder as a close-day push for the oldest day", async () => {
  const day = scenario({
    expo: () => Response.json({ data: [{ id: "t1", status: "ok" }] }),
    prepare: {
      badge: 0,
      deliver: true,
      event: "unclosed_reminder",
      localDate: "2026-12-14",
      locale: "ru",
      oldestDate: "2026-12-09",
      timezone: "Europe/Prague",
      tokens: ["ExponentPushToken[aaaaaaaaaa]"],
      unclosedCount: 5,
      workspaceId: "workspace-1",
    },
  });
  const response = await createHandler({
    env: environment(baseEnvironment),
    fetcher: day.fetcher,
  })(authorizedRequest());
  assert.equal(response.status, 200);
  const [message] = day.expoCalls()[0].body as {
    body: string;
    data: Record<string, unknown>;
    title: string;
  }[];
  assert.equal(message.title, "Незакрытые визиты");
  assert.equal(message.body, "5 визитов с прошлых дней без отметки · с 9.12");
  assert.deepEqual(message.data, {
    date: "2026-12-09",
    reminder: "unclosed_reminder",
    type: "close_day",
    workspaceId: "workspace-1",
  });
  assert.equal(day.finishBody()?.p_success, true);
});

Deno.test("rejects a day push without a valid local date", async () => {
  const day = scenario({
    expo: () => Response.json({ data: [] }),
    prepare: {
      deliver: true,
      event: "close_day",
      localDate: "tomorrow",
      locale: "ru",
      timezone: "Europe/Prague",
      tokens: ["ExponentPushToken[aaaaaaaaaa]"],
      workspaceId: "workspace-1",
    },
  });
  await createHandler({
    env: environment(baseEnvironment),
    fetcher: day.fetcher,
  })(authorizedRequest());
  assert.equal(day.expoCalls().length, 0);
  assert.equal(day.finishBody()?.p_error, "invalid_response");
});
