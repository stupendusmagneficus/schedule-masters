import { assertEquals, assertRejects, assertThrows } from "jsr:@std/assert@1";
import { openEetCertificate } from "./eetCertificate.ts";
import { sendEetEnvelope } from "./eetClient.ts";
import {
  buildSignedEetRequest,
  formatEetAmount,
  formatEetDateTime,
  parseEetResponse,
} from "./eetMessage.ts";

import {
  officialSampleRequest,
  playgroundCertificateBase64,
  playgroundCertificatePassword,
} from "./playgroundFixtures.test-data.ts";

function playgroundP12(): Uint8Array {
  return Uint8Array.from(atob(playgroundCertificateBase64), (char) =>
    char.charCodeAt(0),
  );
}

async function playgroundCertificate() {
  return await openEetCertificate(
    playgroundP12(),
    playgroundCertificatePassword,
  );
}

function capture(text: string, pattern: RegExp): string {
  const match = text.match(pattern);
  if (!match) throw new Error(`Missing ${pattern}`);
  return match[1];
}

Deno.test("reproduces the official GFŘ sample request byte for byte", async () => {
  const sample = officialSampleRequest;
  const expectedDigest = capture(sample, /<ds:DigestValue>([^<]+)/);
  const expectedSignature = capture(sample, /<ds:SignatureValue>([^<]+)/);
  const expectedToken = capture(
    sample,
    /<wsse:BinarySecurityToken[^>]*>([^<]+)/,
  );

  const certificate = await playgroundCertificate();
  const sentAt = new Date("2026-07-01T09:02:18Z");
  const { digestBase64, envelope } = await buildSignedEetRequest(
    {
      datOdesl: sentAt,
      overeni: false,
      prvniZaslani: true,
      uuidZpravy: "03965780-6457-4842-bd80-5f9195c0b8c8",
    },
    {
      celkTrzba: 188580,
      cerpZuct: 302,
      datTrzby: sentAt,
      eicPopl: "CZ00000019",
      idJednotky: 303,
      idPokl: "/5604/MA65",
      poradCis: "00/2224/SO57",
      urcenoCerpZuct: 25,
    },
    certificate.signer,
    { body: "id-73E2DBECC9F62C5AB8177998819768224", token: "X509-test" },
  );

  assertEquals(digestBase64, expectedDigest);
  assertEquals(
    capture(envelope, /<ds:SignatureValue>([^<]+)/),
    expectedSignature,
  );
  assertEquals(certificate.signer.certificateBase64, expectedToken);
  assertEquals(certificate.info.eic, "CZ00000019");
});

Deno.test("rejects a wrong certificate password", async () => {
  await assertRejects(
    () => openEetCertificate(playgroundP12(), "wrong"),
    Error,
    "wrong file or password",
  );
});

Deno.test("formats amounts and dates as the schema requires", () => {
  assertEquals(formatEetAmount(590), "590.00");
  assertEquals(formatEetAmount(0.1 + 0.2), "0.30");
  assertEquals(formatEetAmount(-590.5), "-590.50");
  assertEquals(formatEetAmount(-0.01), "-0.01");
  assertThrows(() => formatEetAmount(100_000_000));
  assertEquals(
    formatEetDateTime(new Date("2026-12-14T13:45:29.123Z")),
    "2026-12-14T13:45:29Z",
  );
});

Deno.test("validates sale fields before signing", async () => {
  const certificate = await playgroundCertificate();
  const header = {
    datOdesl: new Date(),
    prvniZaslani: true,
    uuidZpravy: crypto.randomUUID(),
  };
  const sale = {
    celkTrzba: 100,
    datTrzby: new Date(),
    eicPopl: "CZ00000019",
    idJednotky: 1,
    idPokl: "chvilio-1",
    poradCis: "1",
  };
  await assertRejects(() =>
    buildSignedEetRequest(
      header,
      { ...sale, eicPopl: "12345678" },
      certificate.signer,
    ),
  );
  await assertRejects(() =>
    buildSignedEetRequest(
      header,
      { ...sale, idPokl: "č".repeat(3) },
      certificate.signer,
    ),
  );
  await assertRejects(() =>
    buildSignedEetRequest(
      header,
      { ...sale, poradCis: "x".repeat(26) },
      certificate.signer,
    ),
  );
});

// Response shapes as returned by the Playground on 2026-12-14.
const confirmedResponse = `<soapenv:Envelope xmlns:eet="http://fs.gov.cz/eet/schema/v4" xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"><soapenv:Header/><soapenv:Body><eet:Odpoved><eet:Hlavicka uuid_zpravy="d999b19c-0c25-483a-8ed4-c1e5f88fb1f4" dat_prij="2026-12-14T14:45:34+01:00"/><eet:Potvrzeni pok="12db16c3-fbf8-46f3-a8fc-986a62bc5a5d-ff" test="true"/><eet:Varovani kod_varov="6">id_jednotky neodpovida formatem pridelenemu c. evidencni jednotky</eet:Varovani></eet:Odpoved></soapenv:Body></soapenv:Envelope>`;
const errorResponse = `<soapenv:Envelope xmlns:eet="http://fs.gov.cz/eet/schema/v4" xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"><soapenv:Header/><soapenv:Body><eet:Odpoved><eet:Hlavicka uuid_zpravy="4e5c3dd9-8963-46fa-829a-e8973b724a54" dat_odmit="2026-12-14T14:46:02+01:00"/><eet:Chyba kod="4" test="true">Neplatny podpis SOAP zpravy</eet:Chyba></eet:Odpoved></soapenv:Body></soapenv:Envelope>`;

Deno.test("parses a confirmation with its POK and warnings", () => {
  assertEquals(parseEetResponse(confirmedResponse), {
    kind: "confirmed",
    pok: "12db16c3-fbf8-46f3-a8fc-986a62bc5a5d-ff",
    receivedAt: "2026-12-14T14:45:34+01:00",
    test: true,
    uuidZpravy: "d999b19c-0c25-483a-8ed4-c1e5f88fb1f4",
    warnings: [
      {
        code: 6,
        message:
          "id_jednotky neodpovida formatem pridelenemu c. evidencni jednotky",
      },
    ],
  });
});

Deno.test("parses a rejection with its error code", () => {
  assertEquals(parseEetResponse(errorResponse), {
    code: 4,
    kind: "error",
    message: "Neplatny podpis SOAP zpravy",
    test: true,
    uuidZpravy: "4e5c3dd9-8963-46fa-829a-e8973b724a54",
    warnings: [],
  });
});

Deno.test("treats timeouts and garbage as transport failures to retry", async () => {
  const hanging: typeof fetch = (_input, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () =>
        reject(new DOMException("timed out", "TimeoutError")),
      );
    });
  assertEquals(
    await sendEetEnvelope("https://example.invalid", "<x/>", {
      fetchFn: hanging,
      timeoutMs: 1,
    }),
    { kind: "transport_failure", reason: "timeout" },
  );
  const garbage: typeof fetch = () =>
    Promise.resolve(new Response("<html>maintenance</html>", { status: 503 }));
  assertEquals(
    await sendEetEnvelope("https://example.invalid", "<x/>", {
      fetchFn: garbage,
    }),
    { kind: "transport_failure", reason: "http_503" },
  );
  const ok: typeof fetch = () =>
    Promise.resolve(new Response(confirmedResponse, { status: 200 }));
  const result = await sendEetEnvelope("https://example.invalid", "<x/>", {
    fetchFn: ok,
  });
  assertEquals(result.kind, "response");
});
