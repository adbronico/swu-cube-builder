// What a visitor is looking for in a shared cube. The builder's own filters are in filters.ts.
import type { Card } from '../types.ts';
import { SIDE } from './cards.ts';
import { finder } from './filters.ts';

export interface SharedFilters {
  text: string;
  /** Aspects, or "none" for cards without a primary aspect. */
  aspects: ReadonlySet<string>;
  /** Costs, as text. The highest also stands for everything above it. */
  costs: ReadonlySet<string>;
}
export const NO_SHARED_FILTERS: SharedFilters = {
  text: '',
  aspects: new Set(),
  costs: new Set(),
};
/** This cost and everything above it are picked together. */
const HIGHEST_COST = 8;

export const isFiltered = ({ text, aspects, costs }: SharedFilters) =>
  text.trim() !== '' || aspects.size > 0 || costs.size > 0;

/** Picks a value, or takes it out if it was picked. */
export function toggled(picked: ReadonlySet<string>, value: string): ReadonlySet<string> {
  const next = new Set(picked);
  if (!next.delete(value)) {
    next.add(value);
  }
  return next;
}

/** Leaders and bases have no cost here, because nobody pays for them. */
const costOf = ({ type, cost }: Card): string | null =>
  type === 'leader' || type === 'base' || cost === null
    ? null
    : String(Math.min(cost, HIGHEST_COST));

/**
 * A test for the cards to show. Any of the picked primary aspects will do, and any of the picked sides, but a card needs
 * one of each: with Command, Cunning and Heroism picked, it shows the heroic cards of both colors.
 */
export function sharedMatcher({ text, aspects, costs }: SharedFilters): (card: Card) => boolean {
  const hasWords = finder(text);
  const sides = SIDE.filter((side) => aspects.has(side));
  const primaries = [...aspects].filter((aspect) => !SIDE.some((side) => side === aspect));

  return (card) => {
    const own: string[] = card.aspects;
    const hasPrimary = (aspect: string) =>
      aspect === 'none' ? card.row === 'none' : own.includes(aspect);
    const cost = costOf(card);
    return (
      (!primaries.length || primaries.some(hasPrimary)) &&
      (!sides.length || sides.some((side) => own.includes(side))) &&
      (!costs.size || (cost !== null && costs.has(cost))) &&
      hasWords(card)
    );
  };
}
