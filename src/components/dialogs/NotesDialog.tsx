import { Suspense, lazy, useState } from 'react';
import { MAX_DESCRIPTION, MAX_NOTES } from '../../logic/merge.ts';
import { closeDialog } from '../../state/dialog.ts';
import { downloadText } from '../../state/sharing.ts';
import { editCubeById, openedCube } from '../../state/store.ts';
import type { Cube } from '../../types.ts';
import { ButtonGroup } from '../shared/ButtonGroup.tsx';
import { ErrorBoundary } from '../shared/ErrorBoundary.tsx';
import { Toggle } from '../shared/Toggle.tsx';
import { DialogActions } from './DialogActions.tsx';
import { DialogTitle } from './DialogTitle.tsx';
import { useUnsavedText } from './unsaved-text.ts';

// Loaded when it is first shown, because it is large and few visits need it.
const Markdown = lazy(() => import('../shared/Markdown.tsx'));

const NOTES_PLACEHOLDER = `# How to draft

Drafting instructions, design ideas and so on. You can use Markdown.`;

/** The open cube's description, and its notes in Markdown. */
export function NotesDialog() {
  const [cube] = useState(openedCube); // as it was when the dialog opened: another device may change or delete it
  const [description, setDescription] = useState(cube.description);
  const [notes, setNotes] = useState(cube.notes);
  const [isReading, setIsReading] = useState(cube.notes !== '');
  const [problem, setProblem] = useState('');

  // Only what was changed here, so that the rest keeps what another device made of it.
  const changes: Partial<Cube> = {};
  if (description !== cube.description) {
    changes.description = description.trim();
  }
  if (notes !== cube.notes) {
    changes.notes = notes;
  }
  const isChanged = Object.keys(changes).length > 0;
  useUnsavedText(isChanged);

  const save = () => {
    if (isChanged && !editCubeById(cube.id, changes, 'Saved')) {
      setProblem('This cube was deleted on another device. Download your notes to keep them.');
      return;
    }
    closeDialog();
  };

  const openFile = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    const text = await file.text();
    if (text.length > MAX_NOTES) {
      const limit = MAX_NOTES.toLocaleString();
      setProblem(`That file is too long. Notes can have up to ${limit} characters.`);
      return;
    }
    setProblem('');
    setNotes(text);
  };

  return (
    <div className="pages">
      <DialogTitle>{cube.name}</DialogTitle>
      <label htmlFor="description">Description</label>
      <textarea
        id="description"
        maxLength={MAX_DESCRIPTION}
        placeholder="What is this cube about?"
        value={description}
        onChange={(event) => setDescription(event.target.value)}
      />
      <ButtonGroup label="Notes">
        <Toggle on={!isReading} onClick={() => setIsReading(false)}>
          Write notes
        </Toggle>
        <Toggle on={isReading} onClick={() => setIsReading(true)}>
          Read notes
        </Toggle>
      </ButtonGroup>
      {isReading ? (
        <div className="notes" tabIndex={0}>
          <ErrorBoundary fallback="These notes could not be shown. They are still there under Write notes. If you are offline, or the page was just updated, save them and reload the page.">
            <Suspense fallback="Loading…">
              <Markdown text={notes || '*No notes yet.*'} />
            </Suspense>
          </ErrorBoundary>
        </div>
      ) : (
        <textarea
          aria-label="Notes"
          maxLength={MAX_NOTES}
          placeholder={NOTES_PLACEHOLDER}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      )}
      <div className="hint">
        Share links include the description. The notes are only shared if you choose so.
      </div>
      <label>
        Open a Markdown file{' '}
        <input
          type="file"
          accept=".md,.markdown,.txt"
          onChange={(event) => openFile(event.target.files?.[0])}
        />
      </label>
      <div className="over" role="alert">
        {problem}
      </div>
      <DialogActions>
        <button onClick={closeDialog}>Cancel</button>
        <button disabled={!notes} onClick={() => downloadText(notes, cube.name, 'md')}>
          Download notes
        </button>
        <button onClick={save}>Save</button>
      </DialogActions>
    </div>
  );
}
