import { Suspense, lazy } from 'react';
import { ErrorBoundary } from '../shared/ErrorBoundary.tsx';

// Loaded when it is first shown, because it is large and few cubes need it.
const Markdown = lazy(() => import('../shared/Markdown.tsx'));

/** The author's notes, folded in until someone wants to read them. */
export function SharedNotes({ notes }: { notes: string }) {
  return (
    <details>
      <summary>Notes from the author</summary>
      <div className="notes">
        <ErrorBoundary fallback="These notes could not be shown.">
          <Suspense fallback="Loading…">
            <Markdown text={notes} />
          </Suspense>
        </ErrorBoundary>
      </div>
    </details>
  );
}
