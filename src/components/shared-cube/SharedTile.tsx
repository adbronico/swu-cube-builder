import { openDialog } from '../../state/dialog.ts';
import type { Card } from '../../types.ts';
import { CardImage } from '../cards/CardImage.tsx';

interface Props {
  card: Card;
  /** How many the cube has. */
  count: number;
}

/** A card in a shared cube. Clicking it shows its details. */
export function SharedTile({ card, count }: Props) {
  const hasSeveral = count > 1;
  const label = `Details for ${card.name}${hasSeveral ? `, ${count} copies` : ''}`;

  return (
    <button
      className="shared-tile"
      aria-label={label}
      onClick={() => openDialog({ kind: 'sharedDetails', id: card.id })}
    >
      <CardImage card={card} lazy />
      {hasSeveral && <span className="shared-count">×{count}</span>}
    </button>
  );
}
