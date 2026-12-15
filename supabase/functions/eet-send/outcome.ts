import type { EetSendResult } from "../_shared/eet/eetClient.ts";

export type EetOutcome = {
  readonly outcome: "confirmed" | "retry" | "rejected";
  readonly pok: string | null;
  readonly errorCode: number | null;
  readonly errorMessage: string | null;
  readonly warnings: readonly { code: number; message: string }[];
};

/**
 * Maps one send to what the outbox records. Code -1 and anything that is not
 * an EET answer are temporary: the sale is sent again later with the same
 * identifiers. Every other error code means EET refused the message itself.
 */
export function toEetOutcome(result: EetSendResult): EetOutcome {
  if (result.kind === "transport_failure") {
    return {
      errorCode: null,
      errorMessage: result.reason,
      outcome: "retry",
      pok: null,
      warnings: [],
    };
  }
  const response = result.response;
  if (response.kind === "confirmed") {
    return {
      errorCode: null,
      errorMessage: null,
      outcome: "confirmed",
      pok: response.pok,
      warnings: response.warnings,
    };
  }
  return {
    errorCode: response.code,
    errorMessage: response.message,
    outcome: response.code === -1 ? "retry" : "rejected",
    pok: null,
    warnings: response.warnings,
  };
}
