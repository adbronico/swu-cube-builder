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
  /** The slot that a cell of this row counts. */
  slot: (aspect: MainAspect) => string;
  /** The target for all aspects together. */
  goal?: number;
}

/** A table with a column for each aspect in use, and for any other aspect that has a card in it anyway. */
export function AspectColumns({ rows }: { rows: AspectRow[] }) {
  const { cube, all, source } = useCubeCards();

  const hasCards = (aspect: MainAspect) =>
    rows.some((row) => all.some((card) => inSlot(card, row.slot(aspect), source)));
  const columns = MAIN.filter((aspect) => cube.aspects.includes(aspect) || hasCards(aspect));

  return (
    <table>
      <thead>
        <tr>
          <th aria-label="Target" />
          {columns.map((aspect) => (
            <th key={aspect} title={cap(aspect)}>
              <Dot aspect={aspect} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ name, slot, goal }) => (
          <tr key={name}>
            <th>{name}</th>
            {columns.map((aspect) => (
              <CountCell
                key={aspect}
                cards={all}
                source={source}
                slot={slot(aspect)}
                name={`${cap(aspect)} ${name}`}
                goal={goal === undefined ? undefined : shareOf(goal, cube.aspects, aspect)}
              />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
