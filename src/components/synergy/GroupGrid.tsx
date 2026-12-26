import { sorter } from '../../logic/cards.ts';
import type { SynergyGroup } from '../../logic/synergy.ts';
import type { Card } from '../../types.ts';
import { GroupTile } from './GroupTile.tsx';

interface Props {
  item: SynergyGroup;
  list: Card[];
}

/** Cards to put in a group or take out. Leaders and bases come first, because their pictures are wider. */
export function GroupGrid({ item, list }: Props) {
  const sorted = list.toSorted(sorter('cost'));
  const rows = [
    { shape: 'wide', cards: sorted.filter((card) => card.kind !== 'main') },
    { shape: 'upright', cards: sorted.filter((card) => card.kind === 'main') },
  ].filter((row) => row.cards.length);

  return rows.map(({ shape, cards }) => (
    <div key={shape} className={`shared-grid synergy-grid ${shape}`}>
      {cards.map((card) => (
        <GroupTile key={card.id} item={item} card={card} />
      ))}
    </div>
  ));
}
