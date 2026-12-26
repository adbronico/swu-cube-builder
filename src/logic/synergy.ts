// Synergy groups: ready-made groups of cards that work well together. An editor of the site makes them, for everyone.
import type { Card } from '../types.ts';
import { TRAITS, byId, cards } from './cards.ts';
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
}

export const newGroup = (): SynergyGroup => ({
  id: newId(),
  name: 'New group',
  about: '',
  cards: [],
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
    .map((item): SynergyGroup => ({
      id: item.id,
      name: words(item.name, MAX_GROUP_NAME) || 'Group',
      about: words(item.about, MAX_ABOUT),
      cards: idsIn(item.cards),
    }));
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
});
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
/**
 * The cards that mention a trait in their text, which are the ones that make it worth playing, and the others that have
 * it. A card that has the trait and mentions it too is among the first.
 */
export function cardsForTrait(trait: string): { mentioning: Card[]; others: Card[] } {
  const mentioning = cards.filter((card) => mentions(card.rules, trait));
  const others = cards.filter(
    (card) => card.traits.includes(trait) && !mentions(card.rules, trait),
  );
  return { mentioning, others };
}

export interface TraitCount {
  trait: string;
  /** How many cards mention it in their text. */
  mentioning: number;
  /** How many cards have it, whether they mention it or not. */
  having: number;
}

/**
 * The traits to make groups from. Those that some card mentions are apart, because only they have cards that reward
 * playing them together. Left out are traits that only one card or only bases have, such as most planets, unless a card
 * mentions them.
 */
export function synergyTraits(): { mentioned: TraitCount[]; others: TraitCount[] } {
  const mentioned: TraitCount[] = [];
  const unmentioned: TraitCount[] = [];
  for (const trait of TRAITS) {
    const { mentioning } = cardsForTrait(trait);
    const having = cards.filter((card) => card.traits.includes(trait));
    const counts = { trait, mentioning: mentioning.length, having: having.length };
    if (mentioning.length) {
      mentioned.push(counts);
    } else if (having.length > 1 && having.some((card) => card.type !== 'base')) {
      unmentioned.push(counts);
    }
  }
  return { mentioned, others: unmentioned };
}

/** How many of a group's cards a cube has, out of those that are out. */
export const progressOf = (item: SynergyGroup, cubeCards: string[]) => {
  const known = item.cards.filter((id) => byId.has(id));
  return { inCube: known.filter((id) => cubeCards.includes(id)).length, total: known.length };
};

/** A test for the cards in any of the picked groups. If none of those exists anymore, every card passes. */
export function synergyMatcher(
  groups: SynergyGroup[],
  picked: ReadonlySet<string>,
): (card: Card) => boolean {
  const open = groups.filter((item) => picked.has(item.id));
  if (!open.length) {
    return () => true;
  }
  const ids = new Set(open.flatMap((item) => item.cards));
  return (card) => ids.has(card.id);
}
