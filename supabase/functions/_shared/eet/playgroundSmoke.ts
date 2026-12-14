// Manual check against the EET Playground with GFŘ's public test certificate:
//   deno run --node-modules-dir=none --allow-net supabase/functions/_shared/eet/playgroundSmoke.ts
// Sends a sale, its resend, a storno and a verification-mode message.
import { openEetCertificate } from "./eetCertificate.ts";
import { sendEetEnvelope } from "./eetClient.ts";
import {
  buildSignedEetRequest,
  type EetHeader,
  type EetSale,
  eetEndpoints,
} from "./eetMessage.ts";
import {
  playgroundCertificateBase64,
  playgroundCertificatePassword,
} from "./playgroundFixtures.test-data.ts";

const certificate = await openEetCertificate(
  Uint8Array.from(atob(playgroundCertificateBase64), (char) =>
    char.charCodeAt(0),
  ),
  playgroundCertificatePassword,
);

async function send(label: string, header: EetHeader, sale: EetSale) {
  const { envelope } = await buildSignedEetRequest(
    header,
    sale,
    certificate.signer,
  );
  const startedAt = performance.now();
  const result = await sendEetEnvelope(eetEndpoints.playground, envelope);
  const ms = Math.round(performance.now() - startedAt);
  console.log(label, `${ms}ms`, JSON.stringify(result));
}

const paidAt = new Date();
const sale: EetSale = {
  celkTrzba: 590,
  datTrzby: paidAt,
  eicPopl: certificate.info.eic,
  idJednotky: 1,
  idPokl: "chvilio-smoke",
  poradCis: `SMOKE-${paidAt.getTime()}`,
};
await send(
  "sale",
  { datOdesl: new Date(), prvniZaslani: true, uuidZpravy: crypto.randomUUID() },
  sale,
);
await send(
  "resend",
  {
    datOdesl: new Date(),
    prvniZaslani: false,
    uuidZpravy: crypto.randomUUID(),
  },
  sale,
);
await send(
  "storno",
  { datOdesl: new Date(), prvniZaslani: true, uuidZpravy: crypto.randomUUID() },
  {
    ...sale,
    celkTrzba: -590,
    datTrzby: new Date(),
    poradCis: `${sale.poradCis}-S`,
  },
);
await send(
  "verify",
  {
    datOdesl: new Date(),
    overeni: true,
    prvniZaslani: true,
    uuidZpravy: crypto.randomUUID(),
  },
  { ...sale, poradCis: `${sale.poradCis}-V` },
);
