import { useStore } from '../../state/create-store.ts';
import { openDialog } from '../../state/dialog.ts';
import { saveStatus } from '../../state/save-status.ts';
import { download, shareCube } from '../../state/sharing.ts';
import { copyCube, cubeOf, deleteCube, editCube, newCube, openCube, undo, useCubes } from '../../state/store.ts';
import { toast } from '../../state/toast.ts';
import { SaveButtons } from './SaveButtons.tsx';

/** Picking a cube, and what can be done with a whole cube. */
export function CubeActions() {
  const state = useCubes(), cube = cubeOf(state), empty = !cube.cards.length;
  const rename = () => openDialog({ kind: 'name', title: 'Rename cube', value: cube.name, onSave: (name) => editCube({ name }) });
  return <>
    <select aria-label="Current cube" value={state.current} onChange={(e) => openCube(Number(e.target.value))}>
      {state.cubes.map((q, i) => <option key={q.id} value={i}>{q.name}</option>)}
    </select>
    <div className="row">
      <button onClick={() => openDialog({ kind: 'name', title: 'New cube', value: 'New cube', onSave: newCube })}>New</button>
      <button onClick={rename}>Rename</button>
      <button onClick={copyCube}>Copy</button>
      <button onClick={deleteCube}>Delete</button>
    </div>
    <div className="row">
      <button onClick={() => openDialog({ kind: 'import' })}>Import</button>
      <button onClick={() => openDialog({ kind: 'export' })}>Export</button>
      <button disabled={!state.canUndo} onClick={undo}>Undo</button>
    </div>
    <div className="row">
      <button disabled={empty} onClick={() => { download(cube, 'csv'); toast('Saved as CSV'); }}>Save CSV</button>
      <button disabled={empty} onClick={() => shareCube(cube)}>Copy share link</button>
    </div>
    <div id="saved" className="dim small" role="status">{useStore(saveStatus)}</div>
    <SaveButtons />
    {cube.description && <p className="description">{cube.description}</p>}
    <button className="full" onClick={() => openDialog({ kind: 'notes' })}>{cube.description || cube.notes ? 'Description and notes' : 'Add a description or notes'}</button>
  </>;
}
