// What a cube is like at a glance, for the top of the page that shows a shared cube.
import type { Column, Cube, Row } from '../types.ts';
import { MAIN, SIDE } from './cards.ts';
import { deckOf, isPackCard } from './cube.ts';
import { VIEWS } from './filters.ts';
import { packagesIn } from './packages.ts';
import { LEADERS_DEALT, seatsFor } from './targets.ts';
import { cap, listOf, plural } from './text.ts';

/** How the cube is drafted, in sentences. */
export function draftRules(cube: Cube): string[] {
  const { packs, size } = cube.draft;
  const deck = deckOf(cube);
  const leaders = deck.filter((card) => card.type === 'leader').length;
  const packCards = deck.filter((card) => isPackCard(cube, card)).length;
  const pool = deck.filter((card) => card.type === 'base' && !isPackCard(cube, card)).length;
  const { players } = seatsFor(cube.draft, leaders, packCards);

  const rules = [
    `Each player drafts ${LEADERS_DEALT} leaders first, and then ${plural(packs, 'pack')} of ${plural(size, 'card')}.`,
  ];
  if (players) {
    rules.push(`Enough cards for ${plural(players, 'player')}.`);
  }
  if (cube.rareBases) {
    rules.push('Rare bases are in the draft packs.');
  }
  if (pool) {
    rules.push(`${plural(pool, 'base')} for anyone to use.`);
  }
  return rules;
}

/** The cube's extra rules, in sentences. Most cubes have none. */
export function modificationsOf(cube: Cube): string[] {
  const packages = packagesIn(cube);
  if (!packages.length) {
    return [];
  }
  const count = packages.flatMap(({ lines }) => lines).reduce((sum, line) => sum + line.count, 0);
  const leaders = packages.length === 1 ? '1 leader comes' : `${packages.length} leaders come`;
  return [
    `Packaged cards: ${leaders} with cards of their own, ${count} in all. Those are not in the packs.`,
  ];
}

export interface Breakdown {
  /** The aspects that the cube has cards of. */
  columns: Row[];
  /** For each card type in the cube, how many cards there are in each column. The last row is for all of them. */
  rows: { name: string; counts: number[]; total: number }[];
}

/** How many cards of each type and primary aspect a cube has, counting every copy. */
export function breakdownOf(cube: Cube): Breakdown {
  const deck = deckOf(cube);
  const rowsInOrder: Row[] = [...MAIN, 'multi', 'none'];
  const columns = rowsInOrder.filter((row) => deck.some((card) => card.row === row));
  const types = (['leader', 'ground', 'space', 'event', 'upgrade', 'anyBase'] as const).map(
    (key) => ({ name: key === 'anyBase' ? 'Bases' : VIEWS[key].label, test: VIEWS[key].test }),
  );
  const rows = [...types, { name: 'Total', test: () => true }].map(({ name, test }) => {
    const ofType = deck.filter(test);
    const counts = columns.map((row) => ofType.filter((card) => card.row === row).length);
    return { name, counts, total: ofType.length };
  });
  return { columns, rows: rows.filter(({ total }) => total > 0) };
}

/** Such as "120 Heroism, 118 Villainy and 50 neither". */
export function alignmentSummary(cube: Cube): string {
  const deck = deckOf(cube);
  const columns: Column[] = [...SIDE, 'neutral'];
  return listOf(
    columns
      .map((col) => ({ col, count: deck.filter((card) => card.col === col).length }))
      .filter(({ count }) => count > 0)
      .map(({ col, count }) => `${count} ${col === 'neutral' ? 'neither' : cap(col)}`),
  );
}
