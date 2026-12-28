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
  lines: CardLine[];
}
/** A card, and the ones that come with it if they are shown right below it. */
export interface CardLine extends CountedCard {
  packaged?: CountedCard[];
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
 * cost, so they are always split by aspect, and by name within one. Each has the cards that come with it below it. A
 * search that finds only such a card shows it with its leader. Other cards that cost the same are in order of aspect, so
 * that each color is together.
 */
export function pictureGroups(
  cube: Cube,
  splitBy: SplitBy,
  isShown: (card: Card) => boolean = () => true,
): CardGroup[] {
  const isLeader = VIEWS.leader.test;
  const packages = new Map(
    packagesIn(cube).map(({ leader, lines }) => [
      leader.id,
      isShown(leader) ? lines : lines.filter(({ card }) => isShown(card)),
    ]),
  );
  const leaders = groupsOf(
    cube,
    'aspect',
    (card) => isLeader(card) && (isShown(card) || !!packages.get(card.id)?.length),
  );
  const others = groupsOf(cube, splitBy, (card) => !isLeader(card) && isShown(card));
  const withPackages = (group: CardGroup): CardGroup => ({
    ...group,
    parts: group.parts.map((part) => ({
      ...part,
      lines: part.lines
        .map((line) => ({ ...line, packaged: packages.get(line.card.id) ?? [] }))
        .sort((a, b) => a.card.name.localeCompare(b.card.name)),
    })),
  });
  const inAspectOrder = (group: CardGroup): CardGroup => ({
    ...group,
    parts: group.parts.map((part) => ({
      ...part,
      lines: part.lines.toSorted((a, b) => sorter('aspect')(a.card, b.card)),
    })),
  });
  return [...leaders.map(withPackages), ...others.map(inAspectOrder)];
}

/** The cards that come with leaders, by leader, as a group of their own, for the list in the cube panel. */
export function packageGroups(cube: Cube): CardGroup[] {
  const parts = packagesIn(cube).map(({ leader, lines }) => ({
    title: `With ${leader.name}`,
    count: totalOf(lines),
    lines,
  }));
  const count = parts.reduce((sum, part) => sum + part.count, 0);
  return parts.length ? [{ name: 'Packaged cards', count, parts }] : [];
}
