import { Notes } from '../shared/Notes.tsx';

/** The author's notes, folded in until someone wants to read them. */
export function SharedNotes({ notes }: { notes: string }) {
  return (
    <details>
      <summary>Notes from the author</summary>
      <div className="notes">
        <Notes text={notes} fallback="These notes could not be shown." />
      </div>
    </details>
  );
}
