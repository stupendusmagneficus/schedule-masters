type Fetch = typeof fetch;

/**
 * Wraps fetch so a request that never answers (for example after iOS froze
 * the socket in the background) fails after `timeoutMs` instead of leaving a
 * screen loading forever. A caller's own abort signal keeps working.
 */
export function createFetchWithTimeout(
  timeoutMs: number,
  baseFetch: Fetch = (...args) => fetch(...args),
): Fetch {
  return (input, init) => {
    const controller = new AbortController();
    const callerSignal = init?.signal;
    const abortFromCaller = () => controller.abort();
    if (callerSignal?.aborted) abortFromCaller();
    else callerSignal?.addEventListener("abort", abortFromCaller);
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    return baseFetch(input, { ...init, signal: controller.signal }).finally(
      () => {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", abortFromCaller);
      },
    );
  };
}
