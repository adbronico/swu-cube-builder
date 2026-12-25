import { MAIN } from '../../logic/cards.ts';
import { inSlot } from '../../logic/filters.ts';
import { shareOf } from '../../logic/targets.ts';
import { cap } from '../../logic/text.ts';
import type { MainAspect } from '../../types.ts';
import { Dot } from '../shared/Dot.tsx';
import { CountCell } from './CountCell.tsx';
import { useCubeCards } from './useCubeCards.ts';

export interface AspectRow {
  name: string;
  slot: (aspect: MainAspect) => string;
  /** The target for all aspects together. */
  goal?: number;
}

/** A table with a column for each aspect in use, and for any other aspect that has a card in it anyway. */
export function AspectColumns({ rows }: { rows: AspectRow[] }) {
  const { cube, all, source } = useCubeCards();
  const columns = MAIN.filter((a) => cube.aspects.includes(a) || rows.some(({ slot }) => all.some((c) => inSlot(c, slot(a), source))));
  return <table>
    <thead><tr><th />{columns.map((a) => <th key={a} title={cap(a)}><Dot aspect={a} /></th>)}</tr></thead>
    <tbody>{rows.map(({ name, slot, goal }) => <tr key={name}>
      <th>{name}</th>
      {columns.map((a) => <CountCell key={a} cards={all} source={source} slot={slot(a)} name={`${cap(a)} ${name}`} goal={goal === undefined ? undefined : shareOf(goal, cube.aspects, a)} />)}
    </tr>)}</tbody>
  </table>;
}
