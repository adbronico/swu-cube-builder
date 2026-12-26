import { MAIN, SIDE } from '../../logic/cards.ts';
import { deckGoals } from '../../logic/cube.ts';
import { rowGoals } from '../../logic/targets.ts';
import { cap } from '../../logic/text.ts';
import type { Column, Row } from '../../types.ts';
import { Dot } from '../shared/Dot.tsx';
import { Section } from '../shared/Section.tsx';
import { CountCell } from './CountCell.tsx';
import { progress } from './progress.ts';
import { useCubeCards } from './useCubeCards.ts';

const COLUMNS: Column[] = [...SIDE, 'neutral'];

/** The cards in the draft packs by aspect and alignment, against their targets. */
export function MainDeckTable() {
  const { cube, pack } = useCubeCards();
  const hasCards = (row: Row) => pack.some((card) => card.row === row);
  const aspects = MAIN.filter((aspect) => cube.aspects.includes(aspect) || hasCards(aspect));

  return (
    <Section title="Main deck by aspect (click to filter)">
      <table>
        <thead>
          <tr>
            <th aria-label="Aspect" />
            <th>Heroism</th>
            <th>Villainy</th>
            <th>Neither</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {aspects.map((aspect) => (
            <TableRow key={aspect} row={aspect} name={cap(aspect)} hasDot />
          ))}
          <TableRow row="multi" name="Two or more" />
          <TableRow row="none" name="No primary" />
        </tbody>
      </table>
    </Section>
  );
}

interface TableRowProps {
  row: Row;
  name: string;
  hasDot?: boolean;
}

function TableRow({ row, name, hasDot = false }: TableRowProps) {
  const { cube, pack, source, sides } = useCubeCards();
  const goals = rowGoals(deckGoals(cube), row, cube.aspects, sides);
  const total = pack.filter((card) => card.row === row).length;

  return (
    <tr>
      <th>
        {hasDot && <Dot aspect={row} />}
        {name}
      </th>
      {COLUMNS.map((column) => (
        <CountCell
          key={column}
          cards={pack}
          source={source}
          slot={`main:${row}:${column}`}
          name={`${name}, ${column}`}
          goal={goals?.[column]}
        />
      ))}
      <td className={goals ? progress(total, goals.total) : undefined}>
        {goals?.total ? `${total}/${goals.total}` : total}
      </td>
    </tr>
  );
}
