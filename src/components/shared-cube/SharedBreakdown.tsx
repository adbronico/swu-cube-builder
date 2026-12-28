import { alignmentSummary, breakdownOf } from '../../logic/overview.ts';
import { cap } from '../../logic/text.ts';
import type { Cube, Row } from '../../types.ts';
import { Dot } from '../shared/Dot.tsx';
import { Section } from '../shared/Section.tsx';

/** How many cards of each type and aspect a cube has. */
export function SharedBreakdown({ cube }: { cube: Cube }) {
  const { columns, rows } = breakdownOf(cube);

  return (
    <Section title="Cards by type and aspect">
      <table>
        <thead>
          <tr>
            <th aria-label="Card type" />
            {columns.map((column) => (
              <ColumnHeading key={column} column={column} />
            ))}
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ name, counts, total }) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {counts.map((count, index) => (
                <td key={columns[index]} className={count ? '' : 'zero'}>
                  {count}
                </td>
              ))}
              <td>{total}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hint">Alignment: {alignmentSummary(cube)}</p>
    </Section>
  );
}

function ColumnHeading({ column }: { column: Row }) {
  if (column === 'multi') {
    return (
      <th scope="col" title="Two or more primary aspects">
        Multi
      </th>
    );
  }
  if (column === 'none') {
    return (
      <th scope="col" title="No primary aspect">
        None
      </th>
    );
  }
  return (
    <th scope="col" title={cap(column)} aria-label={cap(column)}>
      <Dot aspect={column} />
    </th>
  );
}
