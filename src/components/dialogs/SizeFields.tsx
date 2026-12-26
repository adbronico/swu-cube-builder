import { MAX_GOAL } from '../../logic/merge.ts';
import { goalsFor } from '../../logic/targets.ts';
import type { Draft, Goals } from '../../types.ts';
import { DraftFields } from '../shared/DraftFields.tsx';
import { NumberField } from '../shared/NumberField.tsx';

/** For how many players a cube is, and what follows from that. */
export interface Size {
  players: number;
  draft: Draft;
  goals: Goals;
}

interface Props {
  size: Size;
  onChange: (size: Size) => void;
  /** The targets for other players or packs. A total that was entered for the old ones would no longer make sense. */
  goalsWith?: (players: number, draft: Draft) => Goals;
  canCountLeaders?: boolean;
}

/** The packs, players and total of a cube that is about to be made. */
export function SizeFields({ size, onChange, goalsWith = goalsFor, canCountLeaders }: Props) {
  const { players, draft, goals } = size;
  const change = (nextPlayers: number, nextDraft: Draft) =>
    onChange({
      players: nextPlayers,
      draft: nextDraft,
      goals: goalsWith(nextPlayers, nextDraft),
    });

  return (
    <>
      <DraftFields
        draft={draft}
        canCountLeaders={canCountLeaders}
        onChange={(next) => change(players, next)}
      />
      <div className="field">
        <span>Players</span>
        <NumberField
          label="Players"
          value={players}
          min={1}
          max={99}
          onCommit={(next) => change(next, draft)}
        />
      </div>
      <div className="field">
        <span>
          {draft.leadersInTotal ? 'Total cards, with leaders' : 'Total cards, without leaders'}
        </span>
        <NumberField
          label="Total cards"
          value={goals.main}
          min={1}
          max={MAX_GOAL}
          onCommit={(main) => onChange({ ...size, goals: { ...goals, main } })}
        />
      </div>
    </>
  );
}
