import { Component, type ReactNode } from 'react';

interface Props {
  /** Shown instead of the contents once something in them has failed. */
  fallback: ReactNode;
  children: ReactNode;
}

/** Keeps a failure in one part of the page from emptying all of it. React only offers this for a class. */
export class ErrorBoundary extends Component<Props, { hasFailed: boolean }> {
  override state = { hasFailed: false };

  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  override render() {
    return this.state.hasFailed ? this.props.fallback : this.props.children;
  }
}
