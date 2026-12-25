import { Suspense, lazy, useState } from 'react';
import { MAX_DESCRIPTION, MAX_NOTES } from '../../logic/merge.ts';
import { closeDialog } from '../../state/dialog.ts';
import { downloadText } from '../../state/sharing.ts';
import { editCube, openedCube } from '../../state/store.ts';
import { Toggle } from '../shared/Toggle.tsx';

const Markdown = lazy(() => import('../shared/Markdown.tsx')); // a large part of the page that few visits need

/** The open cube's description, and its notes in Markdown. */
export function NotesDialog() {
  const cube = openedCube(), [description, setDescription] = useState(cube.description), [notes, setNotes] = useState(cube.notes);
  const [reading, setReading] = useState(cube.notes !== ''), [problem, setProblem] = useState('');
  const save = () => {
    closeDialog();
    if (description !== cube.description || notes !== cube.notes) editCube({ description: description.trim(), notes }, 'Saved');
  };
  const open = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text(), fits = text.length <= MAX_NOTES;
    setProblem(fits ? '' : `That file is too long. Notes can have up to ${MAX_NOTES.toLocaleString()} characters.`);
    if (fits) setNotes(text);
  };
  return <div className="pages">
    <h3>{cube.name}</h3>
    <label htmlFor="description">Description</label>
    <textarea id="description" maxLength={MAX_DESCRIPTION} placeholder="What is this cube about?" value={description} onChange={(e) => setDescription(e.target.value)} />
    <div className="chips">
      <Toggle on={!reading} onClick={() => setReading(false)}>Write notes</Toggle>
      <Toggle on={reading} onClick={() => setReading(true)}>Read notes</Toggle>
    </div>
    {reading
      ? <div className="notes" tabIndex={0}><Suspense fallback="Loading…"><Markdown text={notes || '*No notes yet.*'} /></Suspense></div>
      : <textarea aria-label="Notes" maxLength={MAX_NOTES} placeholder={'# How to draft\n\nDrafting instructions, design ideas and so on. You can use Markdown.'} value={notes} onChange={(e) => setNotes(e.target.value)} />}
    <div className="dim small">Share links include the description, but not the notes.</div>
    <label>Open a Markdown file <input type="file" accept=".md,.markdown,.txt" onChange={(e) => open(e.target.files?.[0])} /></label>
    <div className="over" role="alert">{problem}</div>
    <div className="end">
      <button onClick={closeDialog}>Cancel</button>
      <button disabled={!notes} onClick={() => downloadText(notes, cube.name, 'md')}>Download notes</button>
      <button onClick={save}>Save</button>
    </div>
  </div>;
}
