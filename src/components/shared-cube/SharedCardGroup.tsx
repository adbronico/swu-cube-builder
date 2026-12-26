import type { CardGroup } from '../../logic/card-groups.ts';
import { countOf } from '../../logic/cube.ts';
import type { Cube } from '../../types.ts';
import { SharedTile } from './SharedTile.tsx';

/** The id of a group's element, to jump to it. */
export const groupId = (name: string) => `group-${name.toLowerCase().replaceAll(' ', '-')}`;

/** Leaders and bases, whose pictures are landscape. */
const WIDE = ['Leaders', 'Common bases', 'Rare bases'];

interface Props {
  group: CardGroup;
  cube: Cube;
}

/** All cards of one type, split by cost or aspect. */
export function SharedCardGroup({ group: { name, count, parts }, cube }: Props) {
  return (
    <section id={groupId(name)} className="shared-group">
      <h2 className="group">
        <span>{name}</span>
        <span>{count}</span>
      </h2>
      {parts.map((part) => (
        <div key={part.title} className="shared-part">
          {part.title && (
            <h3 className="group">
              <span>{part.title}</span>
              <span>{part.count}</span>
            </h3>
          )}
          <div className={WIDE.includes(name) ? 'shared-grid wide' : 'shared-grid'}>
            {part.cards.map((card) => (
              <SharedTile key={card.id} card={card} count={countOf(cube, card.id)} />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
