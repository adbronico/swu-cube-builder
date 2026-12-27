import { useState, type ChangeEvent } from 'react';
import { readList, type Imported } from '../../../logic/read-list.ts';
import { closeDialog } from '../../../state/dialog.ts';
import { readFile } from '../../../state/read-file.ts';
import { ErrorBoundary } from '../../shared/ErrorBoundary.tsx';
import { Problem } from '../../shared/Problem.tsx';
import { DialogActions } from '../DialogActions.tsx';
import { DialogTitle } from '../DialogTitle.tsx';
import { ReviewImport } from './ReviewImport.tsx';

/** Asks for a list of cards, and then shows what was understood of it. */
export function ImportDialog() {
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');
  const [imported, setImported] = useState<Imported | null>(null);

  const review = (result: Imported) => {
    const isEmpty = !result.cube.cards.length && !result.unclear.length;
    setProblem(isEmpty ? 'No cards found in this list.' : '');
    setImported(isEmpty ? null : result);
  };

  const openFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    try {
      review(await readFile(file));
    } catch {
      setProblem('This file could not be read. Save it as .xlsx or .csv, or paste its cells here.');
    }
    input.value = ''; // so that the same file can be opened again after a correction
  };

  if (imported) {
    // Someone else may have written the list, so it must not take the page down with it.
    return (
      <ErrorBoundary fallback="This list could not be shown. Press Escape to close it.">
        <ReviewImport imported={imported} onBack={() => setImported(null)} />
      </ErrorBoundary>
    );
  }
  return (
    <>
      <DialogTitle>Import cards</DialogTitle>
      <div className="dim">
        Open a spreadsheet, a CSV or text file or a JSON backup, or paste a list or cells below.
        <br />
        Cards are found by name (Luke Skywalker | Faithful Friend) and by set code (SOR_005).
      </div>
      <textarea
        aria-label="Cards to import"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <input
        type="file"
        accept=".xlsx,.csv,.tsv,.txt,.json"
        aria-label="Open a file"
        onChange={openFile}
      />
      <Problem text={problem} />
      <DialogActions>
        <button onClick={closeDialog}>Cancel</button>
        <button disabled={!text.trim()} onClick={() => review(readList(text))}>
          Next
        </button>
      </DialogActions>
    </>
  );
}
