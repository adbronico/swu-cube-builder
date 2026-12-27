import { withPackaged } from '../../../logic/cube.ts';
import { editCube } from '../../../state/store.ts';
import type { Card } from '../../../types.ts';
import { Stepper } from '../../shared/Stepper.tsx';

interface Props {
  leader: Card;
  card: Card;
  count: number;
  /** Whether to name the leader instead of the card. */
  namesLeader?: boolean;
  /** Whether there can only be one. */
  singleton: boolean;
}

/** A card that comes with a leader: how many, and a button to take it away again. */
export function PackageLine({ leader, card, count, namesLeader = false, singleton }: Props) {
  const setCount = (next: number) => editCube((cube) => withPackaged(cube, leader.id, card, next));

  return (
    <li className="package-line">
      <span className="name">{namesLeader ? leader.name : card.name}</span>
      {!singleton && (
        <Stepper
          label={`Copies of ${card.name} with ${leader.name}`}
          count={count}
          min={1}
          onChange={(by) => setCount(count + by)}
        />
      )}
      <button
        type="button"
        aria-label={`Take ${card.name} away from ${leader.name}`}
        onClick={() => setCount(0)}
      >
        Remove
      </button>
    </li>
  );
}
