export type PageScrollMetrics = {
  readonly offsetY: number;
  readonly viewportHeight: number;
};

export type PageScrollEvents = {
  readonly current: () => PageScrollMetrics;
  readonly emit: (metrics: Partial<PageScrollMetrics>) => void;
  readonly subscribe: (
    listener: (metrics: PageScrollMetrics) => void,
  ) => () => void;
};

/**
 * Shares the dashboard page scroll position with nested views without
 * re-rendering the whole dashboard on every scroll frame.
 */
export function createPageScrollEvents(): PageScrollEvents {
  let metrics: PageScrollMetrics = { offsetY: 0, viewportHeight: 0 };
  const listeners = new Set<(metrics: PageScrollMetrics) => void>();
  return {
    current: () => metrics,
    emit: (next) => {
      metrics = { ...metrics, ...next };
      for (const listener of listeners) listener(metrics);
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
