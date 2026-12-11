export type TicketSummary = {
  readonly invalidTokens: string[];
  readonly okCount: number;
  /** Tickets rejected for a transient reason (for example rate limiting). */
  readonly retryableCount: number;
  /** Tickets rejected permanently for another reason. */
  readonly rejectedCount: number;
};

const transientErrors = new Set(["MessageRateExceeded"]);

/**
 * Parses the body of an Expo push send response. Tickets are returned in the
 * same order as the messages that were sent; `tokens` are those recipients.
 * Returns null when the body does not match that contract.
 */
export function parseExpoTickets(
  body: unknown,
  tokens: readonly string[],
): TicketSummary | null {
  if (!body || typeof body !== "object") return null;
  const data = (body as { readonly data?: unknown }).data;
  if (!Array.isArray(data) || data.length !== tokens.length) return null;

  const summary = {
    invalidTokens: [] as string[],
    okCount: 0,
    rejectedCount: 0,
    retryableCount: 0,
  };
  for (const [index, ticket] of data.entries()) {
    if (!ticket || typeof ticket !== "object") return null;
    const { status, details } = ticket as {
      readonly details?: { readonly error?: unknown } | null;
      readonly status?: unknown;
    };
    if (status === "ok") {
      summary.okCount += 1;
    } else if (status === "error") {
      const code = typeof details?.error === "string" ? details.error : "";
      if (code === "DeviceNotRegistered") {
        summary.invalidTokens.push(tokens[index]);
      } else if (transientErrors.has(code)) {
        summary.retryableCount += 1;
      } else {
        summary.rejectedCount += 1;
      }
    } else {
      return null;
    }
  }
  return summary;
}

export function chunk<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}
