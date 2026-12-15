// EET 2.0 data message (SOAP 1.1, interface v4.1) built and signed without a
// generic XML library. Both signed parts are emitted already in exclusive
// canonical form (xml-exc-c14n, see the GFŘ sample requests), so the digest is
// computed over exactly the bytes that are sent.

export const eetEndpoints = {
  playground: "https://pg.trzbyeet.gov.cz/eet/services/EETServiceSOAP/v4",
  production: "https://trzbyeet.gov.cz/eet/services/EETServiceSOAP/v4",
} as const;

export const eetSoapAction = "http://fs.gov.cz/eet/OdeslaniTrzby";

const ns = {
  ds: "http://www.w3.org/2000/09/xmldsig#",
  ec: "http://www.w3.org/2001/10/xml-exc-c14n#",
  soapenv: "http://schemas.xmlsoap.org/soap/envelope/",
  v4: "http://fs.gov.cz/eet/schema/v4",
  wsse: "http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd",
  wsu: "http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-utility-1.0.xsd",
} as const;

export type EetSale = {
  /** Taxpayer's EIČ (DIČ), e.g. CZ00000019. */
  readonly eicPopl: string;
  /** Evidence unit id from DIS+ (1–999999999). */
  readonly idJednotky: number;
  /** Cash-register id chosen by us, max 20 chars of [0-9a-zA-Z.,:;/#-_ ]. */
  readonly idPokl: string;
  /** Sequence number unique per register, max 25 chars. */
  readonly poradCis: string;
  /** Moment the payment was received. */
  readonly datTrzby: Date;
  /** Total in CZK, negative for a storno. */
  readonly celkTrzba: number;
  /** Optional prepaid amounts (urceno_cerp_zuct / cerp_zuct), CZK. */
  readonly urcenoCerpZuct?: number;
  readonly cerpZuct?: number;
};

export type EetHeader = {
  readonly uuidZpravy: string;
  readonly datOdesl: Date;
  /** false on every resend of the same sale. */
  readonly prvniZaslani: boolean;
  /** true = verification mode: validated, never recorded. */
  readonly overeni?: boolean;
};

export type EetSigner = {
  /** DER of the taxpayer's cash-register certificate, base64. */
  readonly certificateBase64: string;
  /** RSASSA-PKCS1-v1_5 / SHA-256 signature over the given bytes. */
  sign(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array>;
};

const string20 = /^[0-9a-zA-Z.,:;/#\-_ ]{1,20}$/;
const string25 = /^[0-9a-zA-Z.,:;/#\-_ ]{1,25}$/;
const eic = /^CZ[0-9]{8,10}$/;
const uuidV4ish =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/;

/** xs:dateTime without fractions, UTC. */
export function formatEetDateTime(date: Date): string {
  return `${date.toISOString().slice(0, 19)}Z`;
}

/** CastkaType: two decimals, |amount| < 100 000 000. */
export function formatEetAmount(amount: number): string {
  if (!Number.isFinite(amount) || Math.abs(amount) >= 100_000_000) {
    throw new RangeError("EET amount out of range");
  }
  const cents = Math.round(amount * 100);
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(
    2,
    "0",
  )}`;
}

export function validateEetSale(sale: EetSale): void {
  if (!eic.test(sale.eicPopl)) throw new Error("Invalid eic_popl");
  if (
    !Number.isInteger(sale.idJednotky) ||
    sale.idJednotky < 1 ||
    sale.idJednotky > 999_999_999
  ) {
    throw new Error("Invalid id_jednotky");
  }
  if (!string20.test(sale.idPokl)) throw new Error("Invalid id_pokl");
  if (!string25.test(sale.poradCis)) throw new Error("Invalid porad_cis");
  if (Number.isNaN(sale.datTrzby.getTime())) {
    throw new Error("Invalid dat_trzby");
  }
  formatEetAmount(sale.celkTrzba);
}

/** soapenv:Body in exclusive c14n form with InclusiveNamespaces "v4". */
export function canonicalBody(
  bodyId: string,
  header: EetHeader,
  sale: EetSale,
): string {
  validateEetSale(sale);
  if (!uuidV4ish.test(header.uuidZpravy)) {
    throw new Error("Invalid uuid_zpravy");
  }
  // Attributes are sorted by name, as canonical XML requires.
  const hlavicka = `<v4:Hlavicka dat_odesl="${formatEetDateTime(
    header.datOdesl,
  )}"${
    header.overeni === undefined ? "" : ` overeni="${header.overeni}"`
  } prvni_zaslani="${header.prvniZaslani}" uuid_zpravy="${header.uuidZpravy}"></v4:Hlavicka>`;
  const cerp =
    sale.cerpZuct === undefined
      ? ""
      : ` cerp_zuct="${formatEetAmount(sale.cerpZuct)}"`;
  const urceno =
    sale.urcenoCerpZuct === undefined
      ? ""
      : ` urceno_cerp_zuct="${formatEetAmount(sale.urcenoCerpZuct)}"`;
  const data = `<v4:Data celk_trzba="${formatEetAmount(
    sale.celkTrzba,
  )}"${cerp} dat_trzby="${formatEetDateTime(
    sale.datTrzby,
  )}" eic_popl="${sale.eicPopl}" id_jednotky="${sale.idJednotky}" id_pokl="${sale.idPokl}" porad_cis="${sale.poradCis}"${urceno}></v4:Data>`;
  return `<soapenv:Body xmlns:soapenv="${ns.soapenv}" xmlns:v4="${ns.v4}" xmlns:wsu="${ns.wsu}" wsu:Id="${bodyId}"><v4:Trzba>${hlavicka}${data}</v4:Trzba></soapenv:Body>`;
}

/** ds:SignedInfo in exclusive c14n form with InclusiveNamespaces "soapenv v4". */
export function canonicalSignedInfo(
  bodyId: string,
  digestBase64: string,
): string {
  return `<ds:SignedInfo xmlns:ds="${ns.ds}" xmlns:soapenv="${ns.soapenv}" xmlns:v4="${ns.v4}"><ds:CanonicalizationMethod Algorithm="${ns.ec}"><ec:InclusiveNamespaces xmlns:ec="${ns.ec}" PrefixList="soapenv v4"></ec:InclusiveNamespaces></ds:CanonicalizationMethod><ds:SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#rsa-sha256"></ds:SignatureMethod><ds:Reference URI="#${bodyId}"><ds:Transforms><ds:Transform Algorithm="${ns.ec}"><ec:InclusiveNamespaces xmlns:ec="${ns.ec}" PrefixList="v4"></ec:InclusiveNamespaces></ds:Transform></ds:Transforms><ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"></ds:DigestMethod><ds:DigestValue>${digestBase64}</ds:DigestValue></ds:Reference></ds:SignedInfo>`;
}

const encoder = new TextEncoder();

export function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export async function sha256Base64(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(text));
  return toBase64(new Uint8Array(digest));
}

export type BuiltEetRequest = {
  readonly envelope: string;
  readonly digestBase64: string;
};

export async function buildSignedEetRequest(
  header: EetHeader,
  sale: EetSale,
  signer: EetSigner,
  ids: { readonly body: string; readonly token: string } = {
    body: `id-${crypto.randomUUID()}`,
    token: `X509-${crypto.randomUUID()}`,
  },
): Promise<BuiltEetRequest> {
  const body = canonicalBody(ids.body, header, sale);
  const digestBase64 = await sha256Base64(body);
  const signedInfo = canonicalSignedInfo(ids.body, digestBase64);
  const signature = toBase64(await signer.sign(encoder.encode(signedInfo)));
  const security = `<wsse:Security xmlns:wsse="${ns.wsse}" xmlns:wsu="${ns.wsu}"><wsse:BinarySecurityToken EncodingType="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-soap-message-security-1.0#Base64Binary" ValueType="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-x509-token-profile-1.0#X509v3" wsu:Id="${ids.token}">${signer.certificateBase64}</wsse:BinarySecurityToken><ds:Signature xmlns:ds="${ns.ds}">${signedInfo}<ds:SignatureValue>${signature}</ds:SignatureValue><ds:KeyInfo><wsse:SecurityTokenReference><wsse:Reference URI="#${ids.token}" ValueType="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-x509-token-profile-1.0#X509v3"></wsse:Reference></wsse:SecurityTokenReference></ds:KeyInfo></ds:Signature></wsse:Security>`;
  const envelope = `<soapenv:Envelope xmlns:soapenv="${ns.soapenv}" xmlns:v4="${ns.v4}"><soapenv:Header>${security}</soapenv:Header>${body}</soapenv:Envelope>`;
  return { digestBase64, envelope };
}

export type EetResponse =
  | {
      readonly kind: "confirmed";
      readonly pok: string;
      readonly test: boolean;
      readonly uuidZpravy: string | null;
      readonly receivedAt: string | null;
      readonly warnings: readonly EetWarning[];
    }
  | {
      readonly kind: "error";
      readonly code: number;
      readonly message: string;
      readonly test: boolean;
      readonly uuidZpravy: string | null;
      readonly warnings: readonly EetWarning[];
    };

export type EetWarning = { readonly code: number; readonly message: string };

function attribute(tag: string, name: string): string | null {
  const match = tag.match(new RegExp(`\\s${name}="([^"]*)"`));
  return match ? match[1] : null;
}

function decodeText(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
}

/** Parses the Odpoved element of a response, whatever prefix it uses. */
export function parseEetResponse(xml: string): EetResponse {
  const p = "(?:[A-Za-z0-9_]+:)?";
  const header = xml.match(new RegExp(`<${p}Hlavicka\\b[^>]*>`));
  const uuidZpravy = header ? attribute(header[0], "uuid_zpravy") : null;
  const warnings: EetWarning[] = [];
  for (const match of xml.matchAll(
    new RegExp(`<${p}Varovani\\b([^>]*)>([\\s\\S]*?)</${p}Varovani>`, "g"),
  )) {
    warnings.push({
      code: Number(attribute(match[1], "kod_varov")),
      message: decodeText(match[2]),
    });
  }
  const confirmed = xml.match(new RegExp(`<${p}Potvrzeni\\b[^>]*>`));
  if (confirmed) {
    const pok = attribute(confirmed[0], "pok");
    if (!pok) throw new Error("EET confirmation without pok");
    return {
      kind: "confirmed",
      pok,
      receivedAt: header ? attribute(header[0], "dat_prij") : null,
      test: attribute(confirmed[0], "test") === "true",
      uuidZpravy,
      warnings,
    };
  }
  const error = xml.match(
    new RegExp(`<${p}Chyba\\b([^>]*?)(?:/>|>([\\s\\S]*?)</${p}Chyba>)`),
  );
  if (error) {
    return {
      code: Number(attribute(error[1], "kod")),
      kind: "error",
      message: decodeText(error[2] ?? ""),
      test: attribute(error[1], "test") === "true",
      uuidZpravy,
      warnings,
    };
  }
  throw new Error("Unrecognised EET response");
}
