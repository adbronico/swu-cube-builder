// The card list, with the facts about each card that the rest of the page needs.
import { cardSets, updated } from '../../data/index.ts';
import type {
  Aspect,
  Card,
  CardData,
  CardSet,
  CardType,
  Column,
  MainAspect,
  Printing,
  Rarity,
  Row,
  Side,
} from '../types.ts';
import { searchable } from './text.ts';

export { updated };

export const MAIN: MainAspect[] = ['vigilance', 'command', 'aggression', 'cunning'];
export const SIDE: Side[] = ['heroism', 'villainy'];
export const ASPECTS: Aspect[] = [...MAIN, ...SIDE];
export const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'legendary', 'special'];
export const TYPES: CardType[] = ['leader', 'base', 'unit', 'event', 'upgrade'];

// Cards that remove an enemy unit, judged from their rules text. An estimate: it can be corrected on each card.
const REMOVAL = [
  /(?<!when |was |is |be )\bdefeat (?:a|an|another|up to \w+|all|each|that|target|any number of)\b(?! (?:friendly|upgrade|resource|\w+ token))(?:(?!friendly|upgrade)[^.\n]){0,70}?\bunits?\b/i,
  /\bdeals? (?:[2-9]|\d\d|X|damage equal)\b(?:(?!friendly|to (?:a|your|their|the|that|each|an opponent's) base)[^.\n]){0,80}?\bto (?:a|an|another|each|up to \w+|any number of|that|the)\b(?:(?!friendly|base)[^.\n]){0,50}?\bunits?\b/i,
  /\bdeal damage to (?:a|an) (?:(?!friendly|base)[^.\n]){0,30}?\bunit equal\b/i,
  /damage divided/i,
  /[-−–]\d\/[-−–][1-9]/,
  /\breturn (?:a|an|another|up to \w+|each|that)\b(?:(?!friendly|from|discard|upgrade)[^.\n]){0,60}?\bunits?\b(?:(?!from)[^.\n]){0,40}?\bto (?:its|their) owner'?s'? hand/i,
  /\btake control of (?:a|an|that|each) (?:(?!upgrade)[^.\n]){0,40}?\bunit/i,
];
const withoutReminders = (text: string) => text.replace(/\([^)]*\)/g, '');

// Sets that are not out yet are hidden, and appear by themselves once their release date passes.
const now = new Date();
const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
  .map((part) => String(part).padStart(2, '0'))
  .join('-'); // such as 2026-12-24, which sorts like a date
/** The sets that are out, oldest first. */
export const sets = cardSets.filter((set) => set.released && set.released <= today);
const isTwinSuns = (set: CardSet) => /^TS\d/.test(set.code);
/** One row per year of release, then the Twin Suns sets, which are for another way to play. */
export function inYearRows(list: CardSet[]): CardSet[][] {
  const others = list.filter((set) => !isTwinSuns(set));
  const years = Map.groupBy(others, (set) => set.released!.slice(0, 4));
  return [...years.values(), list.filter(isTwinSuns)].filter((row) => row.length);
}
const setOrder: Record<string, number> = Object.fromEntries(
  sets.map((set, index) => [set.code, index]),
);

/** Bases are a pool that everyone can use. Rare ones can be drafted from the packs instead, if the cube says so. */
function kindOf({ type }: CardData, rarity: Rarity): Card['kind'] {
  if (type === 'base') {
    return rarity === 'common' ? 'base' : 'rareBase';
  }
  return type === 'leader' ? 'leader' : 'main';
}

/** Works out the facts about a card that are not in the card files. The printings are the ones that are out. */
function describe(card: CardData, printings: Printing[]): Card {
  const mains = MAIN.filter((aspect) => card.aspects.includes(aspect));
  const sides = SIDE.filter((side) => card.aspects.includes(side));
  const kind = kindOf(card, printings[0].rarity);
  const name = card.title + (card.subtitle ? `, ${card.subtitle}` : '');
  const rules = [card.text, card.backText, card.extraText].join('\n');
  const played = withoutReminders(`${card.text}\n${card.extraText}`);
  return {
    ...card,
    printings,
    name,
    kind,
    printing: printings[printings.length - 1],
    rarity: printings[0].rarity, // the first printing's
    // Where the card is counted in the cube panel's table.
    row: mains.length > 1 ? 'multi' : (mains[0] ?? 'none'),
    col: sides.length === 1 ? sides[0] : 'neutral',
    rules: rules.toLowerCase(),
    search: searchable([name, rules, card.traits.join(' ')].join(' ')),
    looksLikeRemoval: kind === 'main' && REMOVAL.some((pattern) => pattern.test(played)),
  };
}

export const cards: Card[] = cardSets
  .flatMap((set) => set.cards)
  .map((card) => ({
    card,
    printings: card.printings.filter((printing) => printing.set in setOrder),
  }))
  .filter(({ printings }) => printings.length)
  .map(({ card, printings }) => describe(card, printings));

const wordsIn = (field: 'traits' | 'keywords') =>
  [...new Set(cards.flatMap((card) => card[field]))].sort();
export const TRAITS = wordsIn('traits');
export const KEYWORDS = wordsIn('keywords');

export const byId = new Map(cards.map((card) => [card.id, card]));

/** A printing's code, such as SOR_005. */
export const code = (printing: { set: string; number: number | string }): string =>
  `${printing.set}_${String(printing.number).padStart(3, '0')}`;
export const byCode = new Map(
  cards.flatMap((card) => card.printings.map((printing) => [code(printing), card] as const)),
);

/** The card with another of its printings shown. It stays as it is if it has no such printing. */
export function withPrinting(card: Card, printing: Printing | string | undefined): Card {
  const wanted = typeof printing === 'object' ? code(printing) : printing;
  const found = card.printings.find((item) => code(item) === wanted);
  return found && found !== card.printing ? { ...card, printing: found } : card;
}

/** The cards behind a list of ids. Ids that are not in this card list are skipped. */
export const cardsOf = (ids: string[]): Card[] =>
  ids.map((id) => byId.get(id)).filter((card) => card !== undefined);

const ROWS: Row[] = [...MAIN, 'multi', 'none'];
const COLS: Column[] = [...SIDE, 'neutral'];
type Compare = (a: Card, b: Card) => number;
export type Order = 'name' | 'cost' | 'power' | 'hp' | 'set' | 'aspect';
const ORDERS: Record<Order, Compare> = {
  name: (a, b) => a.name.localeCompare(b.name),
  cost: (a, b) => (a.cost ?? -1) - (b.cost ?? -1),
  power: (a, b) => (b.power ?? -1) - (a.power ?? -1),
  hp: (a, b) => (b.hp ?? -1) - (a.hp ?? -1),
  set: (a, b) =>
    setOrder[a.printing.set] - setOrder[b.printing.set] || a.printing.number - b.printing.number,
  // In the order of the cube panel's table.
  aspect: (a, b) =>
    ROWS.indexOf(a.row) - ROWS.indexOf(b.row) || COLS.indexOf(a.col) - COLS.indexOf(b.col),
};
/** Compares two cards by one of the orders above, then by cost and name. */
export const sorter =
  (order: Order): Compare =>
  (a, b) =>
    ORDERS[order](a, b) || ORDERS.cost(a, b) || ORDERS.name(a, b);
