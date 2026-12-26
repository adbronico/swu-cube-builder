// Synergy groups: ready-made groups of cards that work well together. An editor of the site makes them, for everyone.
import type { Card } from '../types.ts';
import { byId, cards, cardsOf } from './cards.ts';
import { newId } from './merge.ts';
import { mentions } from './text.ts';

export const MAX_GROUP_NAME = 40;
export const MAX_ABOUT = 200;

export interface SynergyGroup {
  id: string;
  name: string;
  /** A sentence on how the cards play together. */
  about: string;
  cards: string[];
  /** Which of its cards make the group worth playing. */
  keyCards: string[];
}

export const newGroup = (): SynergyGroup => ({
  id: newId(),
  name: 'New group',
  about: '',
  cards: [],
  keyCards: [],
});

const words = (value: unknown, limit: number) =>
  typeof value === 'string' ? value.trim().slice(0, limit) : '';
const idsIn = (value: unknown): string[] =>
  Array.isArray(value) ? [...new Set(value.filter((id) => typeof id === 'string'))] : [];

/** Keeps only what is valid. Card ids that this page does not know stay, since a newer version may know them. */
export function cleanGroups(data: unknown): SynergyGroup[] {
  if (!Array.isArray(data)) {
    return [];
  }
  const groups = data
    .filter((item) => typeof item?.id === 'string')
    .map((item): SynergyGroup => {
      const ids = idsIn(item.cards);
      return {
        id: item.id,
        name: words(item.name, MAX_GROUP_NAME) || 'Group',
        about: words(item.about, MAX_ABOUT),
        cards: ids,
        keyCards: idsIn(item.keyCards).filter((id) => ids.includes(id)),
      };
    });
  return [...new Map(groups.map((item) => [item.id, item])).values()];
}

// ---------- changing ----------
export const withCards = (item: SynergyGroup, ids: string[]): SynergyGroup => ({
  ...item,
  cards: [...new Set([...item.cards, ...ids])],
});
export const withoutCard = (item: SynergyGroup, id: string): SynergyGroup => ({
  ...item,
  cards: item.cards.filter((other) => other !== id),
  keyCards: item.keyCards.filter((other) => other !== id),
});
/** Marks cards as key cards. Only cards in the group can be. */
export const withKeyCards = (item: SynergyGroup, ids: string[]): SynergyGroup => ({
  ...item,
  keyCards: [...new Set([...item.keyCards, ...ids.filter((id) => item.cards.includes(id))])],
});
export const toggleKeyCard = (item: SynergyGroup, id: string): SynergyGroup =>
  item.keyCards.includes(id)
    ? { ...item, keyCards: item.keyCards.filter((other) => other !== id) }
    : withKeyCards(item, [id]);

/** Moves a group one place earlier (-1) or later (1), if there is a place. */
export function moveGroup(groups: SynergyGroup[], id: string, step: -1 | 1): SynergyGroup[] {
  const from = groups.findIndex((item) => item.id === id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= groups.length) {
    return groups;
  }
  return groups.with(from, groups[to]).with(to, groups[from]);
}

// ---------- finding ----------
/** The cards with a trait, and those that only mention it in their text, such as one that creates such a token. */
export function cardsForTrait(trait: string): { having: Card[]; mentioning: Card[] } {
  const having = cards.filter((card) => card.traits.includes(trait));
  const mentioning = cards.filter(
    (card) => !card.traits.includes(trait) && mentions(card.rules, trait),
  );
  return { having, mentioning };
}

/** The cards of a group that name the trait in their text, which are likely to be key cards. */
export const likelyKeyCards = (item: SynergyGroup, trait: string): string[] =>
  cardsOf(item.cards)
    .filter((card) => mentions(card.rules, trait) && !item.keyCards.includes(card.id))
    .map((card) => card.id);

/** How many of a group's cards a cube has, out of those that are out. */
export const progressOf = (item: SynergyGroup, cubeCards: string[]) => {
  const known = item.cards.filter((id) => byId.has(id));
  return { inCube: known.filter((id) => cubeCards.includes(id)).length, total: known.length };
};

/** A test for the cards in any of the picked groups. If none of those exists anymore, every card passes. */
export function synergyMatcher(
  groups: SynergyGroup[],
  picked: ReadonlySet<string>,
  onlyKeyCards: boolean,
): (card: Card) => boolean {
  const open = groups.filter((item) => picked.has(item.id));
  if (!open.length) {
    return () => true;
  }
  const ids = new Set(open.flatMap((item) => (onlyKeyCards ? item.keyCards : item.cards)));
  return (card) => ids.has(card.id);
}
