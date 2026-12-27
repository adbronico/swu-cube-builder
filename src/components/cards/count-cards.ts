import type { CardList } from '../../logic/card-list.ts';
import { isOut } from '../../logic/cube.ts';
import { onlyPackagedIds } from '../../logic/packages.ts';
import { plural } from '../../logic/text.ts';

/**
 * Sums up the list, such as "853 cards, 12 in cube, 3 ruled out". A count of none is left out: with
 * "Undecided" on, "0 in cube" would look as if the cube were empty.
 */
export function countCards({ shown, source: { cube } }: CardList): string {
  const chosen = new Set(cube.cards);
  const inCube = shown.filter((card) => chosen.has(card.id)).length;
  const ruledOut = shown.filter((card) => isOut(cube, card.id)).length;

  const packaged = onlyPackagedIds(cube);
  const withLeaders = shown.filter((card) => packaged.has(card.id)).length;

  const parts = [plural(shown.length, 'card')];
  if (inCube) {
    parts.push(`${inCube} in cube`);
  }
  if (withLeaders) {
    parts.push(`${withLeaders} with leaders`);
  }
  if (ruledOut) {
    parts.push(`${ruledOut} ruled out`);
  }
  return parts.join(', ');
}
