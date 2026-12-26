import { useStore } from '../../state/create-store.ts';
import { openDialog } from '../../state/dialog.ts';
import { saveStatus } from '../../state/save-status.ts';
import { previewCube } from '../../state/shared-cube.ts';
import { download, openShare } from '../../state/sharing.ts';
import {
  copyCube,
  cubeOf,
  deleteCube,
  editCubeById,
  newCube,
  openCube,
  undo,
  useCubes,
} from '../../state/store.ts';
import { toast } from '../../state/toast.ts';
import { ButtonRow } from '../shared/ButtonRow.tsx';

/** Picking a cube, and what can be done with a whole cube. */
export function CubeActions() {
  const state = useCubes();
  const status = useStore(saveStatus);
  const cube = cubeOf(state);
  const isEmpty = !cube.cards.length;

  const askForNewCube = () => {
    openDialog({ kind: 'name', title: 'New cube', value: 'New cube', onSave: newCube });
  };
  const askForName = () => {
    openDialog({
      kind: 'name',
      title: 'Rename cube',
      value: cube.name,
      onSave: (name) => {
        if (!editCubeById(cube.id, { name })) {
          toast('That cube was deleted on another device.');
        }
      },
    });
  };
  const saveCsv = () => {
    download(cube, 'csv');
    toast('Saved as CSV');
  };

  return (
    <>
      <select
        aria-label="Current cube"
        value={state.current}
        onChange={(event) => openCube(Number(event.target.value))}
      >
        {state.cubes.map(({ id, name }, index) => (
          <option key={id} value={index}>
            {name}
          </option>
        ))}
      </select>
      <ButtonRow>
        <button onClick={askForNewCube}>New</button>
        <button onClick={askForName}>Rename</button>
        <button onClick={copyCube}>Copy</button>
        <button onClick={deleteCube}>Delete</button>
      </ButtonRow>
      <ButtonRow>
        <button onClick={() => openDialog({ kind: 'import' })}>Import</button>
        <button onClick={() => openDialog({ kind: 'export' })}>Export</button>
        <button disabled={!state.canUndo} onClick={undo}>
          Undo
        </button>
      </ButtonRow>
      <ButtonRow>
        <button disabled={isEmpty} onClick={saveCsv}>
          Save CSV
        </button>
        <button disabled={isEmpty} title="See this cube as others see it" onClick={previewCube}>
          Preview
        </button>
        <button disabled={isEmpty} onClick={openShare}>
          Share link
        </button>
      </ButtonRow>
      <p id="saved" className="hint" role="status">
        {status}
      </p>
      {cube.description && <p className="description">{cube.description}</p>}
      <button className="full" onClick={() => openDialog({ kind: 'notes' })}>
        {cube.description || cube.notes ? 'Description and notes' : 'Add a description or notes'}
      </button>
    </>
  );
}
