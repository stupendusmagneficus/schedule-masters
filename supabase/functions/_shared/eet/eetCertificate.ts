// Opens a taxpayer's cash-register certificate (PKCS#12 from DIS+/CA EET) and
// turns it into an EET signer. The private key never leaves this process.
// @deno-types="npm:@types/node-forge@1.3.11"
import forge from "npm:node-forge@1.3.1";
import { type EetSigner, toBase64 } from "./eetMessage.ts";

export type EetCertificateInfo = {
  /** Subject CN, which CA EET sets to the taxpayer's EIČ. */
  readonly eic: string;
  readonly notBefore: Date;
  readonly notAfter: Date;
  readonly serialNumber: string;
  readonly issuer: string;
};

export type OpenedEetCertificate = {
  readonly info: EetCertificateInfo;
  readonly signer: EetSigner;
};

function binaryToBytes(binary: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function bytesToBinary(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return binary;
}

export async function openEetCertificate(
  p12: Uint8Array,
  password: string,
): Promise<OpenedEetCertificate> {
  let parsed: forge.pkcs12.Pkcs12Pfx;
  try {
    const asn1 = forge.asn1.fromDer(bytesToBinary(p12));
    parsed = forge.pkcs12.pkcs12FromAsn1(asn1, password);
  } catch {
    throw new Error(
      "EET certificate could not be opened: wrong file or password",
    );
  }

  const keyBags =
    parsed.getBags({
      bagType: forge.pki.oids.pkcs8ShroudedKeyBag,
    })[forge.pki.oids.pkcs8ShroudedKeyBag] ?? [];
  const plainKeyBags =
    parsed.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag] ??
    [];
  const keyBag = keyBags[0] ?? plainKeyBags[0];
  if (!keyBag?.key) throw new Error("EET certificate has no private key");
  const privateKey = keyBag.key as forge.pki.rsa.PrivateKey;

  // The signing certificate is the one whose public key matches the key.
  const certBags =
    parsed.getBags({ bagType: forge.pki.oids.certBag })[
      forge.pki.oids.certBag
    ] ?? [];
  const certificate = certBags
    .map((bag) => bag.cert)
    .find((cert): cert is forge.pki.Certificate => {
      const publicKey = cert?.publicKey as forge.pki.rsa.PublicKey | undefined;
      if (!publicKey) return false;
      return (
        publicKey.n.equals(privateKey.n) && publicKey.e.equals(privateKey.e)
      );
    });
  if (!certificate) throw new Error("EET certificate does not match its key");

  const pkcs8Der = forge.asn1
    .toDer(forge.pki.wrapRsaPrivateKey(forge.pki.privateKeyToAsn1(privateKey)))
    .getBytes();
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    binaryToBytes(pkcs8Der),
    { hash: "SHA-256", name: "RSASSA-PKCS1-v1_5" },
    false,
    ["sign"],
  );
  const certificateDer = forge.asn1
    .toDer(forge.pki.certificateToAsn1(certificate))
    .getBytes();

  const cn = certificate.subject.getField("CN")?.value ?? "";
  const issuerCn = certificate.issuer.getField("CN")?.value ?? "";
  return {
    info: {
      eic: String(cn),
      issuer: String(issuerCn),
      notAfter: certificate.validity.notAfter,
      notBefore: certificate.validity.notBefore,
      serialNumber: certificate.serialNumber,
    },
    signer: {
      certificateBase64: toBase64(binaryToBytes(certificateDer)),
      async sign(data: Uint8Array<ArrayBuffer>) {
        const signature = await crypto.subtle.sign(
          "RSASSA-PKCS1-v1_5",
          cryptoKey,
          data,
        );
        return new Uint8Array(signature);
      },
    },
  };
}
