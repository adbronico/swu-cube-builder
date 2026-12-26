import { useState, type FormEvent } from 'react';
import { MAX_GOAL } from '../../logic/merge.ts';
import { LEADERS_DEALT, STANDARD_DRAFT, goalsFor } from '../../logic/targets.ts';
import { plural } from '../../logic/text.ts';
import { closeDialog } from '../../state/dialog.ts';
import { newCube } from '../../state/store.ts';
import type { Draft } from '../../types.ts';
import { DraftFields } from '../shared/DraftFields.tsx';
import { NumberField } from '../shared/NumberField.tsx';
import { DialogActions } from './DialogActions.tsx';
import { DialogTitle } from './DialogTitle.tsx';

/** Asks what a new cube is for. Everything has an answer already, so a name is enough. */
export function NewCubeDialog() {
  const [name, setName] = useState('New cube');
  const [players, setPlayers] = useState(4);
  const [draft, setDraft] = useState(STANDARD_DRAFT);
  const [ownTotal, setOwnTotal] = useState<number | null>(null); // null until the person enters one

  const needed = goalsFor(players, draft);
  const total = ownTotal ?? needed.main;

  // A total that was entered for other numbers would no longer make sense.
  const changePlayers = (next: number) => {
    setPlayers(next);
    setOwnTotal(null);
  };
  const changeDraft = (next: Draft) => {
    setDraft(next);
    setOwnTotal(null);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed) {
      closeDialog();
      newCube(trimmed, { draft, goals: { ...needed, main: total } });
    }
  };

  return (
    <form className="new-cube" onSubmit={onSubmit}>
      <DialogTitle>New cube</DialogTitle>
      <input
        id="name"
        aria-label="Cube name"
        autoFocus
        required
        maxLength={80}
        value={name}
        onChange={(event) => setName(event.target.value)}
        onFocus={(event) => event.target.select()}
      />
      <DraftFields draft={draft} onChange={changeDraft} />
      <div className="field">
        <span>Players</span>
        <NumberField label="Players" value={players} min={1} max={99} onCommit={changePlayers} />
      </div>
      <div className="field">
        <span>
          {draft.leadersInTotal ? 'Total cards, with leaders' : 'Total cards, without leaders'}
        </span>
        <NumberField
          label="Total cards"
          value={total}
          min={1}
          max={MAX_GOAL}
          onCommit={setOwnTotal}
        />
      </div>
      <p className="hint">
        A draft for {plural(players, 'player')} uses {needed.main} cards. Leaders are never in the
        packs: each player drafts {LEADERS_DEALT} of them first.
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
