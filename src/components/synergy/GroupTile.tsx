import { withCards, withoutCard, type SynergyGroup } from '../../logic/synergy.ts';
import { openDialog } from '../../state/dialog.ts';
import { editGroup } from '../../state/synergy-draft.ts';
import type { Card } from '../../types.ts';
import { CardImage } from '../cards/CardImage.tsx';

interface Props {
  item: SynergyGroup;
  card: Card;
}

/** A card that can be put in a group or taken out. */
export function GroupTile({ item, card }: Props) {
  const isIn = item.cards.includes(card.id);

  const toggle = () =>
    editGroup(item.id, (old) => (isIn ? withoutCard(old, card.id) : withCards(old, [card.id])));

  return (
    <div className={isIn ? 'tile in' : 'tile'}>
      <button
        className={card.kind === 'main' ? 'pick' : 'pick land'}
        aria-pressed={isIn}
        aria-label={card.name}
        onClick={toggle}
      >
        <CardImage card={card} lazy />
      </button>
      <button
        className="info"
        aria-label={`Details for ${card.name}`}
        onClick={() => openDialog({ kind: 'sharedDetails', id: card.id })}
      >
        i
      </button>
    </div>
  );
}
