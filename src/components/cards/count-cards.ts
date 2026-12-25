import type { CardList } from '../../logic/card-list.ts';
import { isOut } from '../../logic/cube.ts';
import { plural } from '../../logic/text.ts';

/** Sums up the list, such as "853 cards, 12 in cube, 3 ruled out". */
export function countCards({ shown, source: { cube } }: CardList): string {
  const chosen = new Set(cube.cards);
  const inCube = shown.filter((card) => chosen.has(card.id)).length;
  const ruledOut = shown.filter((card) => isOut(cube, card.id)).length;

  const parts = [plural(shown.length, 'card'), `${inCube} in cube`];
  if (ruledOut) {
    parts.push(`${ruledOut} ruled out`);
  }
  return parts.join(', ');
}
