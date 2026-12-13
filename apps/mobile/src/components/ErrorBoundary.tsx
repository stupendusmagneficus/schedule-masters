import { Component, Fragment, type ReactNode } from "react";

import { captureException } from "../lib/crashReporting";

type ErrorBoundaryProps = {
  readonly children: ReactNode;
  /** Short label for the crash report, e.g. "app" or "tab:calendar". */
  readonly area: string;
  readonly renderFallback: (retry: () => void) => ReactNode;
};

type ErrorBoundaryState = {
  readonly attempt: number;
  readonly failed: boolean;
};

/**
 * Catches render errors below it, reports them through the crash reporting
 * adapter and shows a fallback. Retry remounts the whole subtree.
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { attempt: 0, failed: false };

  static getDerivedStateFromError(): Partial<ErrorBoundaryState> {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    captureException(error, { area: this.props.area });
  }

  private retry = () => {
    this.setState((state) => ({ attempt: state.attempt + 1, failed: false }));
  };

  render() {
    if (this.state.failed) return this.props.renderFallback(this.retry);
    return <Fragment key={this.state.attempt}>{this.props.children}</Fragment>;
  }
}
