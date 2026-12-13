/**
 * Shares one in-flight promise per key so identical concurrent loads (an
 * effect plus a Realtime reload, two tabs asking for the same list) hit the
 * network once. `fresh` starts a new request and takes over the key; it is for
 * reloads after a mutation, which must not join a request that began before
 * the write finished.
 */
export function createInFlightLoads() {
  const loads = new Map<string, Promise<unknown>>();
  return {
    run<Value>(
      key: string,
      load: () => Promise<Value>,
      { fresh = false }: { readonly fresh?: boolean } = {},
    ): Promise<Value> {
      const existing = loads.get(key);
      if (existing && !fresh) return existing as Promise<Value>;
      const request = load().finally(() => {
        if (loads.get(key) === request) loads.delete(key);
      });
      loads.set(key, request);
      return request;
    },
  };
}
