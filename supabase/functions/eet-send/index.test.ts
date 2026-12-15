import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  playgroundCertificateBase64,
  playgroundCertificatePassword,
} from "../_shared/eet/playgroundFixtures.test-data.ts";
import { createHandler, parsePrepared } from "./index.ts";
import { toEetOutcome } from "./outcome.ts";

const serviceRoleKey = "service-role-key";

const confirmed =
  '<soapenv:Envelope xmlns:eet="http://fs.gov.cz/eet/schema/v4" xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"><soapenv:Body><eet:Odpoved><eet:Hlavicka uuid_zpravy="00000000-0000-4000-8000-000000000001" dat_prij="2027-01-05T10:00:01+01:00"/><eet:Potvrzeni pok="12db16c3-fbf8-46f3-a8fc-986a62bc5a5d-ff" test="true"/></eet:Odpoved></soapenv:Body></soapenv:Envelope>';
const temporaryError =
  '<soapenv:Envelope xmlns:eet="http://fs.gov.cz/eet/schema/v4" xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"><soapenv:Body><eet:Odpoved><eet:Hlavicka uuid_zpravy="00000000-0000-4000-8000-000000000001" dat_odmit="2027-01-05T10:00:01+01:00"/><eet:Chyba kod="-1" test="true">Docasna technicka chyba</eet:Chyba></eet:Odpoved></soapenv:Body></soapenv:Envelope>';

function prepared(overrides: Record<string, unknown> = {}) {
  return {
    amount: 750,
    attempts: 1,
    certificate: {
      p12: playgroundCertificateBase64,
      password: playgroundCertificatePassword,
    },
    eic: "CZ00000019",
    environment: "playground",
    firstSent: true,
    id: "m1",
    receiptNumber: "1",
    registerId: "chvilio",
    saleAt: "2027-01-05T09:00:00+00:00",
    unitId: 141,
    ...overrides,
  };
}

function run(options: {
  readonly prepare: unknown;
  readonly eetBody?: string;
  readonly eetStatus?: number;
}) {
  const finished: Record<string, unknown>[] = [];
  const sentEnvelopes: string[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    const url = String(input);
    const body = JSON.parse(String(init?.body ?? "{}"));
    if (url.endsWith("/rpc/claim_eet_messages")) {
      return Response.json([{ attempts: 1, id: "m1" }]);
    }
    if (url.endsWith("/rpc/prepare_eet_message")) {
      return Response.json(options.prepare);
    }
    if (url.endsWith("/rpc/finish_eet_message")) {
      finished.push(body);
      return new Response(null, { status: 204 });
    }
    return new Response(null, { status: 404 });
  };
  const eetFetcher: typeof fetch = async (_input, init) => {
    sentEnvelopes.push(String(init?.body));
    return new Response(options.eetBody ?? confirmed, {
      status: options.eetStatus ?? 200,
    });
  };
  const handler = createHandler({
    env: new Map([
      ["SUPABASE_URL", "https://db.test"],
      ["SUPABASE_SERVICE_ROLE_KEY", serviceRoleKey],
    ]),
    eetFetcher,
    fetcher,
    newUuid: () => "00000000-0000-4000-8000-000000000001",
    now: () => new Date("2027-01-05T09:00:01Z"),
  });
  return {
    finished,
    response: handler(
      new Request("https://fn.test/eet-send", {
        headers: { authorization: `Bearer ${serviceRoleKey}` },
        method: "POST",
      }),
    ),
    sentEnvelopes,
  };
}

Deno.test("eet-send rejects callers without the worker token", async () => {
  const handler = createHandler({
    env: new Map([
      ["SUPABASE_URL", "https://db.test"],
      ["SUPABASE_SERVICE_ROLE_KEY", serviceRoleKey],
    ]),
    fetcher: async () => Response.json(false),
  });
  const response = await handler(
    new Request("https://fn.test/eet-send", {
      headers: { authorization: "Bearer guess" },
      method: "POST",
    }),
  );
  assertEquals(response.status, 401);
});

Deno.test("eet-send signs, sends and records the POK", async () => {
  const { finished, response, sentEnvelopes } = run({ prepare: prepared() });
  assertEquals(await (await response).json(), {
    confirmed: 1,
    processed: 1,
    rejected: 0,
    retry: 0,
  });
  assertEquals(sentEnvelopes.length, 1);
  assert(sentEnvelopes[0].includes('prvni_zaslani="true"'));
  assert(sentEnvelopes[0].includes('celk_trzba="750.00"'));
  assertEquals(finished, [
    {
      p_attempt: 1,
      p_error_code: null,
      p_error_message: null,
      p_id: "m1",
      p_message_uuid: "00000000-0000-4000-8000-000000000001",
      p_outcome: "confirmed",
      p_pok: "12db16c3-fbf8-46f3-a8fc-986a62bc5a5d-ff",
      p_warnings: [],
    },
  ]);
});

Deno.test("eet-send marks a resend and retries a temporary error", async () => {
  const { finished, response, sentEnvelopes } = run({
    eetBody: temporaryError,
    prepare: prepared({ firstSent: false }),
  });
  await response;
  assert(sentEnvelopes[0].includes('prvni_zaslani="false"'));
  assertEquals(finished[0].p_outcome, "retry");
  assertEquals(finished[0].p_error_code, -1);
});

Deno.test("eet-send keeps the sale when the certificate cannot be opened", async () => {
  const { finished, response, sentEnvelopes } = run({
    prepare: prepared({
      certificate: { p12: playgroundCertificateBase64, password: "wrong" },
    }),
  });
  await response;
  assertEquals(sentEnvelopes.length, 0);
  assertEquals(finished[0].p_outcome, "retry");
  assertEquals(finished[0].p_error_message, "certificate_unavailable");
});

Deno.test("eet-send retries when settings or certificate are missing", async () => {
  const { finished, response } = run({
    prepare: prepared({ certificate: null }),
  });
  await response;
  assertEquals(finished[0].p_outcome, "retry");
  assertEquals(finished[0].p_error_message, "message_not_ready");
  assertEquals(parsePrepared(null), null);
});

Deno.test("EET outcomes: rejected codes are not retried", () => {
  assertEquals(
    toEetOutcome({
      kind: "response",
      response: {
        code: 4,
        kind: "error",
        message: "Neplatny podpis",
        test: true,
        uuidZpravy: null,
        warnings: [],
      },
    }).outcome,
    "rejected",
  );
  assertEquals(
    toEetOutcome({ kind: "transport_failure", reason: "timeout" }).outcome,
    "retry",
  );
});
