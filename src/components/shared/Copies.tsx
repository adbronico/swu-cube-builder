import { countOf, printingsOf, withCount } from '../../logic/cube.ts';
import { MAX_COPIES } from '../../logic/merge.ts';
import { editCube } from '../../state/store.ts';
import type { Card } from '../../types.ts';

/** Buttons to change how many of a card the cube has. */
export function Copies({ card, count }: { card: Card; count: number }) {
  const change = (by: number) =>
    editCube((cube) => withCount(cube, card.id, countOf(cube, card.id) + by, printingsOf([card])));
  return (
    <div className="copies" role="group" aria-label={`Copies of ${card.name}`}>
      <button aria-label="One fewer" disabled={!count} onClick={() => change(-1)}>
        −
      </button>
      <span aria-live="polite">{count}</span>
      <button aria-label="One more" disabled={count >= MAX_COPIES} onClick={() => change(1)}>
        +
      </button>
    </div>
  );
}
