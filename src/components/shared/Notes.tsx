import { Suspense, lazy } from 'react';
import { ErrorBoundary } from './ErrorBoundary.tsx';

// Loaded when it is first shown, because it is large and few visits need it.
const Markdown = lazy(() => import('./Markdown.tsx'));

interface Props {
  text: string;
  /** Shown instead if the notes cannot be. */
  fallback: string;
}

/** A cube's notes, laid out from their Markdown. */
export function Notes({ text, fallback }: Props) {
  return (
    <ErrorBoundary fallback={fallback}>
      <Suspense fallback="Loading…">
        <Markdown text={text} />
      </Suspense>
    </ErrorBoundary>
  );
}
