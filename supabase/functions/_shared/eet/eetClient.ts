import {
  type EetResponse,
  eetSoapAction,
  parseEetResponse,
} from "./eetMessage.ts";

/** The law requires waiting at least 2 s for a confirmation. */
export const eetMinimumTimeoutMs = 2_000;

export type EetSendResult =
  | { readonly kind: "response"; readonly response: EetResponse }
  | {
      /** Nothing usable came back: resend with prvni_zaslani=false. */
      readonly kind: "transport_failure";
      readonly reason: string;
    };

export async function sendEetEnvelope(
  endpoint: string,
  envelope: string,
  options: {
    readonly timeoutMs?: number;
    readonly fetchFn?: typeof fetch;
  } = {},
): Promise<EetSendResult> {
  const timeoutMs = Math.max(options.timeoutMs ?? 5_000, eetMinimumTimeoutMs);
  const fetchFn = options.fetchFn ?? fetch;
  let text: string;
  try {
    const response = await fetchFn(endpoint, {
      body: envelope,
      headers: {
        "content-type": "text/xml; charset=utf-8",
        SOAPAction: eetSoapAction,
      },
      method: "POST",
      signal: AbortSignal.timeout(timeoutMs),
    });
    text = await response.text();
    if (!response.ok && !text.includes("Odpoved")) {
      return { kind: "transport_failure", reason: `http_${response.status}` };
    }
  } catch (error) {
    const name = error instanceof Error ? error.name : "unknown";
    return {
      kind: "transport_failure",
      reason: name === "TimeoutError" ? "timeout" : "network",
    };
  }
  try {
    return { kind: "response", response: parseEetResponse(text) };
  } catch {
    return { kind: "transport_failure", reason: "unparseable_response" };
  }
}
