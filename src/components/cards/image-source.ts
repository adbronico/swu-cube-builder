import type { Card } from '../../types.ts';

// Card pictures are links to the publisher's own copies; nothing is stored here. Set this to false to use text cards
// everywhere. A card also becomes one by itself if its picture does not load.
const SHOW_IMAGES = true;

/** The address of a card's front, or of a leader's deployed side. Every picture address on the page comes from here. */
export const imageOf = (card: Card, back = false): string | undefined => (SHOW_IMAGES && (back ? card.printing.back : card.printing.img)) || undefined;

/** Power and HP, as text. */
export function statsOf(card: Card): string {
  if (card.power === null) return card.hp === null ? '' : `${card.hp} HP`;
  const plus = card.type === 'upgrade' ? '+' : '';
  return `${plus}${card.power} / ${plus}${card.hp}`;
}
