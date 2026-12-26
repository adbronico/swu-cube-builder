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
/** Wording that names a trait without making it worth playing more cards with it. */
const IN_PASSING = [
  /\([^)]*\)/g, // reminder text, such as how Piloting works
  /\bwithout an? [^.\n]*/g,
  /\battach\b[^.\n]*? to an? [^.\n]*/g, // where an upgrade can go
  /\bas an upgrade (to|on) an? [^.\n]*/g,
];

/** Whether a card's text gives a reason to play a trait. This is a guess from the wording, for an editor to check. */
function paysOff(card: Card, trait: string): boolean {
  if (!mentions(card.rules, trait)) {
    return false; // most cards, so the slower part below is only for a few
  }
  const longerTraits = TRAITS.filter((other) => other !== trait && mentions(other, trait)); // such as Bounty Hunter
  const text = [...IN_PASSING, ...longerTraits].reduce<string>(
    (rest, passing) => rest.replaceAll(passing, ' '),
    card.rules,
  );
  return mentions(text, trait);
}

/** The cards that are likely to pay off a trait, whether they have it or not, and the others that have it. */
export function cardsForTrait(trait: string): { payoffs: Card[]; others: Card[] } {
  const payoffs = cards.filter((card) => paysOff(card, trait));
  const others = cards.filter((card) => card.traits.includes(trait) && !payoffs.includes(card));
  return { payoffs, others };
}

export interface TraitCount {
  trait: string;
  /** How many cards are likely to pay it off. */
  payoffs: number;
  /** How many cards have it, whether they pay it off or not. */
  having: number;
}

/**
 * The traits to make groups from. Those that some card pays off are apart, because only they reward playing their cards
 * together. Left out are traits that only one card or only bases have, such as most planets, unless a card pays them off.
 */
export function synergyTraits(): { rewarded: TraitCount[]; others: TraitCount[] } {
  const rewarded: TraitCount[] = [];
  const unrewarded: TraitCount[] = [];
  for (const trait of TRAITS) {
    const { payoffs } = cardsForTrait(trait);
    const having = cards.filter((card) => card.traits.includes(trait));
    const counts = { trait, payoffs: payoffs.length, having: having.length };
    if (payoffs.length) {
      rewarded.push(counts);
    } else if (having.length > 1 && having.some((card) => card.type !== 'base')) {
      unrewarded.push(counts);
    }
  }
  return { rewarded, others: unrewarded };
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
