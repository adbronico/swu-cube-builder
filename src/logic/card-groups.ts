// A cube's cards in groups, for the cube panel and for the page that shows a shared cube.
import type { Card, Cube, Row } from '../types.ts';
import { cardsOf, sorter } from './cards.ts';
import { countOf } from './cube.ts';
import { cap } from './text.ts';

/** What the cards of a group are split by. */
export type SplitBy = 'cost' | 'aspect';

/** The cards of a group that have the same cost or aspect. */
export interface CardPart {
  /** Null for cards without a cost, such as bases, when split by cost. */
  title: string | null;
  /** How many cards there are, counting every copy. */
  count: number;
  cards: Card[];
}
export interface CardGroup {
  name: string;
  count: number;
  parts: CardPart[];
}

/** Every card is in exactly one of these. */
const GROUPS: { name: string; includes: (card: Card) => boolean }[] = [
  { name: 'Leaders', includes: (card) => card.type === 'leader' },
  { name: 'Common bases', includes: (card) => card.kind === 'base' },
  { name: 'Rare bases', includes: (card) => card.kind === 'rareBase' },
  { name: 'Ground units', includes: (card) => card.type === 'unit' && card.arena === 'ground' },
  { name: 'Space units', includes: (card) => card.type === 'unit' && card.arena === 'space' },
  { name: 'Events', includes: (card) => card.type === 'event' },
  { name: 'Upgrades', includes: (card) => card.type === 'upgrade' },
];

const ROW_TITLES: Partial<Record<Row, string>> = {
  multi: 'Two or more aspects',
  none: 'No primary aspect',
};
const TITLES: Record<SplitBy, (card: Card) => string | null> = {
  // Bases are listed with a cost of 0, but nobody pays for them. One leader has no cost.
  cost: (card) => (card.type === 'base' || card.cost === null ? null : `Cost ${card.cost}`),
  aspect: (card) => ROW_TITLES[card.row] ?? cap(card.row),
};

/** The cube's cards by type, and then by cost or aspect. Groups without cards are left out. */
export function groupsOf(
  cube: Cube,
  splitBy: SplitBy = 'cost',
  isShown: (card: Card) => boolean = () => true,
): CardGroup[] {
  const cards = cardsOf(cube.cards).filter(isShown).sort(sorter(splitBy));
  const countAll = (list: Card[]) => list.reduce((sum, card) => sum + countOf(cube, card.id), 0);

  return GROUPS.map(({ name, includes }) => {
    const list = cards.filter(includes);
    const parts = [...Map.groupBy(list, TITLES[splitBy])].map(([title, partCards]) => ({
      title,
      count: countAll(partCards),
      cards: partCards,
    }));
    return { name, count: countAll(list), parts };
  }).filter(({ parts }) => parts.length);
}
