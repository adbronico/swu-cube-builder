import type { Card } from '../../types.ts';

// Card pictures are links to the publisher's own copies; nothing is stored here. Set this to false to use text cards
// everywhere. A card also becomes one by itself if its picture does not load.
const SHOW_IMAGES = true;

/** The address of a card's front, or of a leader's deployed side. Every picture address on the page comes from here. */
export function imageOf(card: Card, back = false): string | undefined {
  if (!SHOW_IMAGES) {
    return undefined;
  }
  return (back ? card.printing.back : card.printing.img) ?? undefined;
}

/** The addresses of all the pictures that a card's tile shows. */
export function imagesOf(card: Card, bothSides: boolean): string[] {
  const front = imageOf(card);
  const back = bothSides && card.type === 'leader' ? imageOf(card, true) : undefined;
  return [front, back].filter((src) => src !== undefined);
}

/** Power and HP, as text. */
export function statsOf(card: Card): string {
  if (card.power === null) {
    return card.hp === null ? '' : `${card.hp} HP`;
  }
  const plus = card.type === 'upgrade' ? '+' : '';
  return `${plus}${card.power} / ${plus}${card.hp}`;
}
