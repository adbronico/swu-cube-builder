import type { Cube } from '../types.ts';
import { countsLeaders } from './cube.ts';
import type { Cell } from './lists.ts';
import { packagesIn } from './packages.ts';

const yesOrNo = (value: boolean) => (value ? 'Yes' : 'No');

/** The cube's name, targets and packs, for the second sheet of an Excel file. */
export const factsOf = (cube: Cube): Cell[][] => [
  ['Setting', 'Value'],
  ['Name', cube.name],
  ['Singleton', yesOrNo(cube.singleton)],
  ['Leader target', cube.uncapLeaders ? 'No cap' : cube.goals.leader],
  [countsLeaders(cube) ? 'Total target, with leaders' : 'Main deck target', cube.goals.main],
  ['Packs per player', cube.draft.packs],
  ['Cards per pack', cube.draft.size],
  ...packagesIn(cube).map(({ leader, lines }) => [
    `With ${leader.name}`,
    lines.map(({ card, count }) => `${count} ${card.name}`).join('; '),
  ]),
];
