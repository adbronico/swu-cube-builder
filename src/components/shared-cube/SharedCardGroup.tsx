import type { CardGroup } from '../../logic/card-groups.ts';
import { SharedTile } from './SharedTile.tsx';

/** The id of a group's element, to jump to it. */
export const groupId = (name: string) => `group-${name.toLowerCase().replaceAll(' ', '-')}`;

/** Leaders and bases, whose pictures are landscape. */
const WIDE = ['Leaders', 'Common bases', 'Rare bases'];

/** All cards of one type, split by cost or aspect. The cards that come with a leader are right below it. */
export function SharedCardGroup({ group: { name, count, parts } }: { group: CardGroup }) {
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
            {part.lines.map(({ card, count: copies, packaged = [] }) => (
              <div key={card.id}>
                <SharedTile card={card} count={copies} />
                {packaged.length > 0 && (
                  <div className="shared-package" role="group" aria-label={`With ${card.name}`}>
                    {packaged.map((own) => (
                      <SharedTile key={own.card.id} card={own.card} count={own.count} />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
