import { useState, type FormEvent } from 'react';
import { LEADERS_DEALT, STANDARD_DRAFT, goalsFor } from '../../logic/targets.ts';
import { plural } from '../../logic/text.ts';
import { closeDialog } from '../../state/dialog.ts';
import { newCube } from '../../state/store.ts';
import { CubeNameField } from './CubeNameField.tsx';
import { DialogActions } from './DialogActions.tsx';
import { DialogTitle } from './DialogTitle.tsx';
import { SizeFields, type Size } from './SizeFields.tsx';

const START: Size = { players: 4, draft: STANDARD_DRAFT, goals: goalsFor(4, STANDARD_DRAFT) };

/** Asks what a new cube is for. Everything has an answer already, so a name is enough. */
export function NewCubeDialog() {
  const [name, setName] = useState('New cube');
  const [size, setSize] = useState(START);
  const { players, draft, goals } = size;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed) {
      closeDialog();
      newCube(trimmed, { draft, goals });
    }
  };

  return (
    <form className="new-cube" onSubmit={onSubmit}>
      <DialogTitle>New cube</DialogTitle>
      <CubeNameField name={name} onChange={setName} autoFocus />
      <SizeFields size={size} onChange={setSize} />
      <p className="hint">
        A draft for {plural(players, 'player')} uses {goalsFor(players, draft).main} cards. Leaders
        are never in the packs: each player drafts {LEADERS_DEALT} of them first.
      </p>
      <p className="hint">You can change all of this at any time, under Size and targets.</p>
      <DialogActions>
        <button type="button" onClick={closeDialog}>
          Cancel
        </button>
        <button>Create</button>
      </DialogActions>
    </form>
  );
}
