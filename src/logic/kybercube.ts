import type { CountedCard } from '../types.ts';
import type { Cell } from './lists.ts';

/**
 * The table that kybercube.com reads when someone imports a CSV file into a cube there. The site needs a quantity, and
 * a name or a set and number. The columns are named and ordered as in its own CSV export, because it then finds
 * them by itself. It looks for "title" before "subtitle", so the title has to come first.
 */
export function kyberCubeTable(lines: CountedCard[]): Cell[][] {
  const rows = lines.map(({ card, count }) => {
    const [first] = card.printings; // KyberCube lists a card under the set it first came out in
    return [card.title, card.subtitle, count, first.set, first.number];
  });
  return [['Card Title', 'Card Subtitle', 'Quantity', 'Set', 'Card Number'], ...rows];
}
