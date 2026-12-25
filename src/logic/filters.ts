// Which cards the list shows.
import type { Card, Cube, MainAspect, Side } from '../types.ts';
import { MAIN, SIDE, cards, type Order } from './cards.ts';
import { isOut, isPackCard, isRemoval, sidesOf } from './cube.ts';
import { cap, fold } from './text.ts';

/** What the filters look at besides the cards: the open cube, and the corrections to which cards are removal. */
export interface Source { cube: Cube; removal: Record<string, boolean> }

export type ViewKey = 'ground' | 'space' | 'upgrade' | 'event' | 'leader' | 'base' | 'rareBase' | 'all';
export const VIEWS: Record<ViewKey, { label: string; test: (card: Card) => boolean }> = {
  ground: { label: 'Ground units', test: (c) => c.type === 'unit' && c.arena === 'ground' },
  space: { label: 'Space units', test: (c) => c.type === 'unit' && c.arena === 'space' },
  upgrade: { label: 'Upgrades', test: (c) => c.type === 'upgrade' },
  event: { label: 'Events', test: (c) => c.type === 'event' },
  leader: { label: 'Leaders', test: (c) => c.type === 'leader' },
  base: { label: 'Common bases', test: (c) => c.kind === 'base' },
  rareBase: { label: 'Rare bases', test: (c) => c.kind === 'rareBase' },
  all: { label: 'All', test: () => true },
};
export const VIEW_KEYS = Object.keys(VIEWS) as ViewKey[];

/** The filter buttons, by group. Within a group, any number can be on. */
export type PickGroup = 'set' | 'show' | 'aspect' | 'outside' | 'mode' | 'cost' | 'rarity';
export type Picks = Record<PickGroup, ReadonlySet<string>>;
/** Groups where only one button can be on. */
const SINGLE: PickGroup[] = ['show', 'mode'];

export interface Filters {
  view: ViewKey;
  sort: Order;
  picks: Picks;
  /** A count in the cube panel whose cards are shown, as "kind:detail:detail". */
  slot: string | null;
  text: string;
  trait: string;
  keyword: string;
}

const none: ReadonlySet<string> = new Set();
const noPicks: Picks = { set: none, show: none, aspect: none, outside: none, mode: none, cost: none, rarity: none };
export const NO_FILTERS: Filters = { view: 'ground', sort: 'aspect', picks: noPicks, slot: null, text: '', trait: '', keyword: '' };
/** Clears everything but the card type and the order. */
export const clearFilters = ({ view, sort }: Filters): Filters => ({ ...NO_FILTERS, view, sort });

export function togglePick(filters: Filters, group: PickGroup, value: string): Filters {
  const old = filters.picks[group], next = new Set(SINGLE.includes(group) ? [] : old);
  if (old.has(value)) next.delete(value); else next.add(value);
  return { ...filters, picks: { ...filters.picks, [group]: next } };
}

// ---------- slots ----------
/** Whether a deck of these primary aspects and this side could play the card on-aspect. */
export const onAspect = (card: Card, mains: string[], side: string) => card.aspects.every((a) => a === side || mains.includes(a));

/** A card fits a pair's theme if it has or mentions the trait, keyword or word, and that pair could play it. */
function fitsTheme(card: Card, theme: string, cube: Cube): boolean {
  const [a, b, side] = theme.split('|'), word = (cube.themes[theme] ?? '').trim().toLowerCase();
  if (!word || card.kind !== 'main' || !onAspect(card, [a, b], side)) return false;
  if (card.traits.includes(word) || card.keywords.includes(word) || card.title.toLowerCase().includes(word)) return true;
  const literal = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z])${literal}s?(?![a-z])`).test(card.rules);
}

/** Whether a card counts towards one of the counts in the cube panel. */
export function inSlot(card: Card, slot: string, { cube, removal }: Source): boolean {
  const [kind, first, second] = slot.split(':');
  switch (kind) {
    case 'main': return isPackCard(cube, card) && card.row === first && card.col === second;
    case 'leader': return card.type === 'leader' && card.row === first && card.col === second;
    case 'base': case 'rareBase': return card.kind === kind && card.row === first;
    case 'unit': return card.type === 'unit';
    case 'space': return VIEWS.space.test(card);
    case 'removal': return isRemoval(removal, card);
    case 'theme': return fitsTheme(card, first, cube);
    default: return false;
  }
}

export function toggleSlot(filters: Filters, slot: string): Filters {
  if (filters.slot === slot) return { ...filters, slot: null };
  const kind = slot.split(':')[0];
  return { ...filters, slot, view: VIEW_KEYS.find((key) => key === kind) ?? 'all' };
}
export function withView(filters: Filters, view: ViewKey, source: Source): Filters {
  const { slot } = filters;
  const keepsSlot = slot && cards.some((c) => VIEWS[view].test(c) && inSlot(c, slot, source));
  return { ...filters, view, slot: keepsSlot ? slot : null };
}

// ---------- the cube's own limits ----------
export interface Limits { side: Side | null; mains: MainAspect[] }

/** What the list is limited to by the cube's alignment and aspects. Asking for something outside them lifts that limit. */
export function limitsOf({ picks, slot }: Filters, cube: Cube): Limits {
  const lifted = picks.outside.size > 0 || picks.show.has('in') || picks.show.has('cut'), sides = sidesOf(cube);
  const outside = MAIN.filter((a) => !cube.aspects.includes(a)), inSlotName = slot?.split(/[:|]/) ?? [];
  return {
    side: lifted || slot || SIDE.some((a) => picks.aspect.has(a)) || sides.length > 1 ? null : sides[0],
    mains: lifted || outside.some((a) => picks.aspect.has(a) || inSlotName.includes(a)) ? MAIN : cube.aspects,
  };
}
/** Leaders must be of the side shown. Other cards only must not be of the opposite one. None may need an aspect left out. */
export function fitsCube(card: Card, { side, mains }: Limits): boolean {
  const sideFits = !side || card.col === side || (card.col === 'neutral' && card.type !== 'leader');
  return sideFits && MAIN.every((a) => mains.includes(a) || !card.aspects.includes(a));
}
export const limitNames = ({ side, mains }: Limits) => [...(mains.length < MAIN.length ? mains : []), ...(side ? [side] : [])].map(cap);

/** Drops the filters that would override the limits, after the cube's alignment or aspects were changed. */
export function dropOverrides(filters: Filters, aspects: string[]): Filters {
  const aspect = new Set([...filters.picks.aspect].filter((a) => !aspects.includes(a)));
  return { ...filters, slot: null, picks: { ...filters.picks, outside: none, aspect } };
}

// ---------- matching ----------
function aspectsMatch(card: Card, { aspect, mode }: Picks): boolean {
  if (!aspect.size) return true;
  const own = card.aspects.length ? card.aspects : ['none'];
  if (mode.has('all')) return [...aspect].every((a) => (own as string[]).includes(a));
  return mode.has('only') ? own.every((a) => aspect.has(a)) : own.some((a) => aspect.has(a));
}

/** A test for the filters a person set. The card type and the cube's own limits are checked apart from this. */
export function matcher({ picks, slot, text, trait, keyword }: Filters, source: Source): (card: Card) => boolean {
  const { cube } = source, chosen = new Set(cube.cards), words = fold(text).split(/\s+/);
  const passes = (pick: ReadonlySet<string>, value: string) => !pick.size || pick.has(value);
  const stateOf = ({ id }: Card) => (chosen.has(id) ? 'in' : isOut(cube, id) ? 'cut' : 'maybe');
  return (card) => passes(picks.rarity, card.rarity)
    && passes(picks.cost, card.cost === null ? '' : String(Math.min(card.cost, 8)))
    && passes(picks.show, stateOf(card))
    && (!picks.set.size || card.printings.some((p) => picks.set.has(p.set)))
    && (!trait || card.traits.includes(trait))
    && (!keyword || card.keywords.includes(keyword))
    && aspectsMatch(card, picks)
    && (!slot || inSlot(card, slot, source))
    && words.every((word) => card.search.includes(word));
}
