import { countOf, printingsOf, withCount } from '../../logic/cube.ts';
import { editCube } from '../../state/store.ts';
import type { Card } from '../../types.ts';
import { Stepper } from './Stepper.tsx';

/** Buttons to change how many of a card the cube has. */
export function Copies({ card, count }: { card: Card; count: number }) {
  const change = (by: number) =>
    editCube((cube) => withCount(cube, card.id, countOf(cube, card.id) + by, printingsOf([card])));
  return <Stepper label={`Copies of ${card.name}`} count={count} onChange={change} />;
}
