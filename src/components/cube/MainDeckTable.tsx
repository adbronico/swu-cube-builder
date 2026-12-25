import { MAIN, SIDE } from '../../logic/cards.ts';
import { rowGoals } from '../../logic/targets.ts';
import { cap } from '../../logic/text.ts';
import type { Column, Row } from '../../types.ts';
import { Dot } from '../shared/Dot.tsx';
import { progress } from './Bar.tsx';
import { CountCell } from './CountCell.tsx';
import { useCubeCards } from './useCubeCards.ts';

const COLUMNS: Column[] = [...SIDE, 'neutral'];
const nameOf = (row: Row) => (row === 'multi' ? 'Two or more' : row === 'none' ? 'No primary' : cap(row));

/** The cards in the draft packs by aspect and alignment, against their targets. */
export function MainDeckTable() {
  const { cube, pack, source, sides } = useCubeCards();
  const rows: Row[] = [...MAIN.filter((a) => cube.aspects.includes(a) || pack.some((c) => c.row === a)), 'multi', 'none'];
  return <>
    <h2>Main deck by aspect (click to filter)</h2>
    <table>
      <thead><tr><th /><th>Heroism</th><th>Villainy</th><th>Neither</th><th>Total</th></tr></thead>
      <tbody>{rows.map((row) => {
        const goal = rowGoals(cube.goals, row, cube.aspects, sides), total = pack.filter((c) => c.row === row).length;
        return <tr key={row}>
          <th>{row !== 'multi' && row !== 'none' && <Dot aspect={row} />}{nameOf(row)}</th>
          {COLUMNS.map((col) => <CountCell key={col} cards={pack} source={source} slot={`main:${row}:${col}`} name={`${nameOf(row)}, ${col}`} goal={goal?.[col]} />)}
          <td className={goal ? progress(total, goal.total) : ''}>{total}{goal?.total ? `/${goal.total}` : ''}</td>
        </tr>;
      })}</tbody>
    </table>
  </>;
}
