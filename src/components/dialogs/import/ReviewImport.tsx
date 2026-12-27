import { useState, type FormEvent } from 'react';
import { byId } from '../../../logic/cards.ts';
import { addDeck, deckOf } from '../../../logic/cube.ts';
import { countsOf, goalsToFit, withPicked, type Imported } from '../../../logic/read-list.ts';
import { listOf, plural } from '../../../logic/text.ts';
import { closeDialog } from '../../../state/dialog.ts';
import { addCube, editCubeById, openedCube } from '../../../state/store.ts';
import type { Card, Draft } from '../../../types.ts';
import { Checkbox } from '../../shared/Checkbox.tsx';
import { CubeNameField } from '../CubeNameField.tsx';
import { Problem } from '../../shared/Problem.tsx';
import { DialogActions } from '../DialogActions.tsx';
import { DialogTitle } from '../DialogTitle.tsx';
import { SizeFields } from '../SizeFields.tsx';
import { useUnsavedText } from '../unsaved-text.ts';
import { UnclearLines } from './UnclearLines.tsx';

const MAX_NAMED = 4;

interface Props {
  imported: Imported;
  onBack: () => void;
}

/** What was understood of a list: the cards to ask about, and the settings to confirm. Nothing is added before that. */
export function ReviewImport({ imported, onBack }: Props) {
  const { cube, unclear, repeated } = imported;
  const [open] = useState(openedCube); // another device may delete it while the dialog is open
  const [name, setName] = useState(cube.name);
  const [singleton, setSingleton] = useState(cube.singleton);
  const [rareBases, setRareBases] = useState(cube.rareBases);
  const [size, setSize] = useState({
    players: imported.players,
    draft: cube.draft,
    goals: cube.goals,
  });
  const [picks, setPicks] = useState(() =>
    unclear.map(({ isLikely, suggestions }) => (isLikely ? suggestions[0].id : null)),
  );
  const [problem, setProblem] = useState('');
  useUnsavedText(true);

  const picked = unclear.flatMap(({ count, suggestions }, index) => {
    const id = picks[index];
    // A suggestion may be another printing than the newest, if the line had its set code.
    const card = suggestions.find((other) => other.id === id) ?? byId.get(id ?? '');
    return card ? [{ card, count }] : [];
  });
  const { draft, goals } = size;
  const settings = { name: name.trim(), singleton, rareBases, draft, goals };
  const result = withPicked({ ...cube, ...settings }, picked);
  const cardCount = deckOf(result).length;
  const leftOut = unclear.length - picked.length;
  const hasRareBases = deckOf(result).some((card) => card.kind === 'rareBase');

  const goalsWith = (players: number, nextDraft: Draft) =>
    goalsToFit(players, nextDraft, countsOf({ ...cube, rareBases }, unclear));

  const message = `Imported ${plural(cardCount, 'card')}${leftOut ? `, left out ${plural(leftOut, 'line')}` : ''}`;
  const create = (event: FormEvent) => {
    event.preventDefault();
    if (result.name) {
      closeDialog();
      addCube(result, message);
    }
  };
  const addToOpen = () => {
    if (editCubeById(open.id, (current) => addDeck(current, result), message)) {
      closeDialog();
    } else {
      setProblem('That cube was deleted on another device. Create a new cube instead.');
    }
  };

  return (
    <form className="review" onSubmit={create}>
      <DialogTitle>Check the import</DialogTitle>
      <div>
        Found {plural(deckOf({ ...cube, singleton: false }).length, 'card')}.
        {unclear.length > 0 && ` ${plural(unclear.length, 'line')} to check.`}
      </div>
      {unclear.length > 0 && (
        <UnclearLines
          lines={unclear}
          picks={picks}
          onPick={(index, id) => setPicks(picks.with(index, id))}
        />
      )}
      <h4>Is this right?</h4>
      <CubeNameField name={name} onChange={setName} />
      <Checkbox checked={singleton} onChange={setSingleton}>
        Singleton (one of each card)
      </Checkbox>
      {repeated.length > 0 && <p className="hint">Listed more than once: {namesOf(repeated)}.</p>}
      {hasRareBases && (
        <Checkbox checked={rareBases} onChange={setRareBases}>
          Include rare bases in the draft packs
        </Checkbox>
      )}
      <SizeFields
        size={size}
        onChange={setSize}
        goalsWith={goalsWith}
        canCountLeaders={!cube.uncapLeaders}
      />
      <p className="hint">
        These are guesses from the list. You can change all of them later, under Size and targets.
      </p>
      {leftOut > 0 && <p className="over">{plural(leftOut, 'line')} will be left out.</p>}
      <Problem text={problem} />
      <DialogActions>
        <button type="button" onClick={onBack}>
          Back
        </button>
        <button type="button" disabled={!cardCount} onClick={addToOpen}>
          Add to {open.name}
        </button>
        <button disabled={!cardCount}>Create cube</button>
      </DialogActions>
    </form>
  );
}

function namesOf(list: Card[]): string {
  const names = list.slice(0, MAX_NAMED).map((card) => card.name);
  const more = list.length - names.length;
  return more ? `${names.join('; ')}; and ${more} more` : listOf(names);
}
