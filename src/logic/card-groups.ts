// A cube's cards in groups, for the cube panel and for the page that shows a shared cube.
import type { Card, CountedCard, Cube, Row } from '../types.ts';
import { sorter } from './cards.ts';
import { cardsIn, countOf } from './cube.ts';
import { VIEWS } from './filters.ts';
import { packagesIn } from './packages.ts';
import { cap } from './text.ts';

/** What the cards of a group are split by. */
export type SplitBy = 'cost' | 'aspect';

/** The cards of a group that have the same cost or aspect. */
export interface CardPart {
  /** Null for cards without a cost, such as bases, when split by cost. */
  title: string | null;
  /** How many cards there are, counting every copy. */
  count: number;
  lines: CountedCard[];
}
export interface CardGroup {
  name: string;
  count: number;
  parts: CardPart[];
}

/** Every card is in exactly one of these. */
const GROUPS = (['leader', 'base', 'rareBase', 'ground', 'space', 'event', 'upgrade'] as const).map(
  (key) => VIEWS[key],
);

const ROW_TITLES: Partial<Record<Row, string>> = {
  multi: 'Two or more aspects',
  none: 'No primary aspect',
};
const TITLES: Record<SplitBy, (card: Card) => string | null> = {
  // Bases are listed with a cost of 0, but nobody pays for them. One leader has no cost.
  cost: (card) => (card.type === 'base' || card.cost === null ? null : `Cost ${card.cost}`),
  aspect: (card) => ROW_TITLES[card.row] ?? cap(card.row),
};

const totalOf = (lines: CountedCard[]) => lines.reduce((sum, { count }) => sum + count, 0);

/** The cube's cards by type, and then by cost or aspect. Groups without cards are left out. */
export function groupsOf(
  cube: Cube,
  splitBy: SplitBy = 'cost',
  isShown: (card: Card) => boolean = () => true,
): CardGroup[] {
  const lines = cardsIn(cube)
    .filter(isShown)
    .sort(sorter(splitBy))
    .map((card) => ({ card, count: countOf(cube, card.id) }));

  return GROUPS.map(({ label, test }) => {
    const list = lines.filter(({ card }) => test(card));
    const parts = [...Map.groupBy(list, ({ card }) => TITLES[splitBy](card))].map(
      ([title, partLines]) => ({ title, count: totalOf(partLines), lines: partLines }),
    );
    return { name: label, count: totalOf(list), parts };
  }).filter(({ parts }) => parts.length);
}

/**
 * The groups on the page that shows a cube as pictures. Leaders are drafted apart from the rest and nobody pays their
 * cost, so they are always split by aspect, and by name within one.
 */
export function pictureGroups(
  cube: Cube,
  splitBy: SplitBy,
  isShown: (card: Card) => boolean = () => true,
): CardGroup[] {
  const isLeader = VIEWS.leader.test;
  const leaders = groupsOf(cube, 'aspect', (card) => isLeader(card) && isShown(card));
  const others = groupsOf(cube, splitBy, (card) => !isLeader(card) && isShown(card));
  return [...leaders.map(sortedByName), ...others, ...packageGroups(cube, isShown)];
}

const sortedByName = (group: CardGroup): CardGroup => ({
  ...group,
  parts: group.parts.map((part) => ({
    ...part,
    lines: part.lines.toSorted((a, b) => a.card.name.localeCompare(b.card.name)),
  })),
});

/** The cards that come with leaders, by leader, as a group of their own. A leader that is shown has all of them shown. */
export function packageGroups(
  cube: Cube,
  isShown: (card: Card) => boolean = () => true,
): CardGroup[] {
  const parts = packagesIn(cube)
    .map(({ leader, lines }) => ({
      title: `With ${leader.name}`,
      lines: isShown(leader) ? lines : lines.filter(({ card }) => isShown(card)),
    }))
    .filter(({ lines }) => lines.length)
    .map((part) => ({ ...part, count: totalOf(part.lines) }));
  const count = parts.reduce((sum, part) => sum + part.count, 0);
  return parts.length ? [{ name: 'Packaged cards', count, parts }] : [];
}
