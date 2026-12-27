import { cardsIn, withPackaged } from '../../../logic/cube.ts';
import { MAX_PACKAGED } from '../../../logic/merge.ts';
import { packageOf, packagesIn } from '../../../logic/packages.ts';
import { editCube } from '../../../state/store.ts';
import type { Card, Cube } from '../../../types.ts';
import { PackageLine } from './PackageLine.tsx';

/** The leaders that a card comes with, and a menu to add it to another one. */
export function CardPackages({ cube, card }: { cube: Cube; card: Card }) {
  const packages = packagesIn(cube).flatMap(({ leader, lines }) => {
    const line = lines.find((other) => other.card.id === card.id);
    return line ? [{ leader, count: line.count }] : [];
  });
  const has = new Set(packages.map(({ leader }) => leader.id));
  const leaders = cardsIn(cube).filter((other) => other.type === 'leader');
  const others = leaders
    .filter(({ id }) => !has.has(id) && packageOf(cube, id).length < MAX_PACKAGED)
    .sort((a, b) => a.name.localeCompare(b.name));

  const add = (leaderId: string) => editCube((current) => withPackaged(current, leaderId, card, 1));

  return (
    <section className="package">
      <h4>Comes with a leader</h4>
      {packages.length > 0 && (
        <ul>
          {packages.map(({ leader, count }) => (
            <PackageLine
              key={leader.id}
              leader={leader}
              card={card}
              count={count}
              singleton={cube.singleton}
              namesLeader
            />
          ))}
        </ul>
      )}
      {others.length > 0 && (
        <select
          aria-label="Package with a leader"
          value=""
          onChange={(event) => add(event.target.value)}
        >
          <option value="">Package with a leader…</option>
          {others.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      )}
      {!leaders.length && <p className="dim">Add leaders to the cube first.</p>}
    </section>
  );
}
