// Which cards the list shows.
import type { Card, Cube, MainAspect, Side } from '../types.ts';
import { MAIN, SIDE, cards, type Order } from './cards.ts';
import { isOut, isPackCard, isRemoval, sidesOf } from './cube.ts';
import { cap, fold } from './text.ts';

/** What the filters look at besides the cards: the open cube, and the corrections to which cards are removal. */
export interface Source {
  cube: Cube;
  removal: Record<string, boolean>;
}

export type ViewKey =
  'ground' | 'space' | 'upgrade' | 'event' | 'leader' | 'base' | 'rareBase' | 'all';
export const VIEWS: Record<ViewKey, { label: string; test: (card: Card) => boolean }> = {
  ground: {
    label: 'Ground units',
    test: (card) => card.type === 'unit' && card.arena === 'ground',
  },
  space: { label: 'Space units', test: (card) => card.type === 'unit' && card.arena === 'space' },
  upgrade: { label: 'Upgrades', test: (card) => card.type === 'upgrade' },
  event: { label: 'Events', test: (card) => card.type === 'event' },
  leader: { label: 'Leaders', test: (card) => card.type === 'leader' },
  base: { label: 'Common bases', test: (card) => card.kind === 'base' },
  rareBase: { label: 'Rare bases', test: (card) => card.kind === 'rareBase' },
  all: { label: 'All', test: () => true },
};
export const VIEW_KEYS = Object.keys(VIEWS) as ViewKey[];

/** The filter buttons, by group. Within a group, any number can be on. */
export type PickGroup = 'set' | 'show' | 'aspect' | 'outside' | 'mode' | 'cost' | 'rarity';
type Picks = Record<PickGroup, ReadonlySet<string>>;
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
/** Cards must have every aspect picked, until the person turns that off. */
const startPicks: Picks = {
  set: none,
  show: none,
  aspect: none,
  outside: none,
  mode: new Set(['all']),
  cost: none,
  rarity: none,
};
export const NO_FILTERS: Filters = {
  view: 'ground',
  sort: 'aspect',
  picks: startPicks,
  slot: null,
  text: '',
  trait: '',
  keyword: '',
};
/** Puts everything but the card type and the order back to how it starts. */
export const clearFilters = ({ view, sort }: Filters): Filters => ({ ...NO_FILTERS, view, sort });

export function togglePick(filters: Filters, group: PickGroup, value: string): Filters {
  const old = filters.picks[group];
  const next = new Set(SINGLE.includes(group) ? [] : old);
  if (old.has(value)) {
    next.delete(value);
  } else {
    next.add(value);
  }
  return { ...filters, picks: { ...filters.picks, [group]: next } };
}

// ---------- slots ----------
/** Whether a deck of these primary aspects and this side could play the card on-aspect. */
export const onAspect = (card: Card, mains: string[], side: string) =>
  card.aspects.every((aspect) => aspect === side || mains.includes(aspect));

/** Kept, because each word is looked for in every card. */
const patterns = new Map<string, RegExp>();

/** Finds a whole word, or its plural. */
function patternFor(word: string): RegExp {
  let pattern = patterns.get(word);
  if (!pattern) {
    const literal = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // characters with a meaning of their own
    pattern = new RegExp(`(^|[^a-z])${literal}s?(?![a-z])`);
    patterns.set(word, pattern);
  }
  return pattern;
}

/** A card fits a pair's theme if it has or mentions the trait, keyword or word, and that pair could play it. */
function fitsTheme(card: Card, theme: string, cube: Cube): boolean {
  const [first, second, side] = theme.split('|');
  const word = (cube.themes[theme] ?? '').trim().toLowerCase();
  if (!word || card.kind !== 'main' || !onAspect(card, [first, second], side)) {
    return false;
  }
  const isNamed =
    card.traits.includes(word) ||
    card.keywords.includes(word) ||
    card.title.toLowerCase().includes(word);
  if (isNamed) {
    return true;
  }
  return patternFor(word).test(card.rules);
}

/** Whether a card counts towards one of the counts in the cube panel. */
export function inSlot(card: Card, slot: string, { cube, removal }: Source): boolean {
  const [kind, first, second] = slot.split(':');
  switch (kind) {
    case 'main':
      return isPackCard(cube, card) && card.row === first && card.col === second;
    case 'leader':
      return card.type === 'leader' && card.row === first && card.col === second;
    case 'base':
    case 'rareBase':
      return card.kind === kind && card.row === first;
    case 'unit':
      return card.type === 'unit';
    case 'space':
      return VIEWS.space.test(card);
    case 'removal':
      return isRemoval(removal, card);
    case 'theme':
      return fitsTheme(card, first, cube);
    default:
      return false;
  }
}

/** Shows a slot's cards, or everything again if they were already shown. */
export function toggleSlot(filters: Filters, slot: string): Filters {
  if (filters.slot === slot) {
    return { ...filters, slot: null };
  }
  const [kind] = slot.split(':');
  const view = VIEW_KEYS.find((key) => key === kind) ?? 'all';
  return { ...filters, slot, view };
}
/** Switches to another card type. The slot stays if it has cards of that type. */
export function withView(filters: Filters, view: ViewKey, source: Source): Filters {
  const { slot } = filters;
  const keepsSlot =
    slot && cards.some((card) => VIEWS[view].test(card) && inSlot(card, slot, source));
  return { ...filters, view, slot: keepsSlot ? slot : null };
}

// ---------- the cube's own limits ----------
export interface Limits {
  /** The only side shown, or null for both. */
  side: Side | null;
  /** The primary aspects shown. */
  mains: MainAspect[];
}

/** What the list is limited to by the cube's alignment and aspects. Asking for something outside them lifts that limit. */
export function limitsOf({ picks, slot }: Filters, cube: Cube): Limits {
  const showsAll = picks.outside.size > 0 || picks.show.has('in') || picks.show.has('cut');
  if (showsAll) {
    return { side: null, mains: MAIN };
  }

  const sides = sidesOf(cube);
  const picksSide = SIDE.some((side) => picks.aspect.has(side));
  const slotParts = slot?.split(/[:|]/) ?? [];
  const isAskedFor = (aspect: MainAspect) => picks.aspect.has(aspect) || slotParts.includes(aspect);
  const asksForOther = MAIN.some((aspect) => !cube.aspects.includes(aspect) && isAskedFor(aspect));

  return {
    side: slot || picksSide || sides.length > 1 ? null : sides[0],
    mains: asksForOther ? MAIN : cube.aspects,
  };
}
/** Whether a card is within the limits. Leaders must be of the side shown. Other cards only must not be of the opposite one. */
export function fitsCube(card: Card, { side, mains }: Limits): boolean {
  const sideFits = !side || card.col === side || (card.col === 'neutral' && card.type !== 'leader');
  const needsOther = MAIN.some(
    (aspect) => card.aspects.includes(aspect) && !mains.includes(aspect),
  );
  return sideFits && !needsOther;
}
/** What the limits are, to tell the person. All four aspects together are no limit. */
export function limitNames({ side, mains }: Limits): string[] {
  const names: string[] = mains.length < MAIN.length ? [...mains] : [];
  if (side) {
    names.push(side);
  }
  return names.map(cap);
}

/** Drops the filters that would override the limits, after the cube's alignment or aspects were changed. */
export function dropOverrides(filters: Filters, aspects: string[]): Filters {
  const kept = [...filters.picks.aspect].filter((aspect) => !aspects.includes(aspect));
  return {
    ...filters,
    slot: null,
    picks: { ...filters.picks, outside: none, aspect: new Set(kept) },
  };
}

// ---------- matching ----------
function aspectsMatch(card: Card, picks: Picks): boolean {
  const picked = picks.aspect;
  if (!picked.size) {
    return true;
  }
  const own: string[] = card.aspects.length ? card.aspects : ['none'];
  if (picks.mode.has('all')) {
    return [...picked].every((aspect) => own.includes(aspect));
  }
  if (picks.mode.has('only')) {
    return own.every((aspect) => picked.has(aspect));
  }
  return own.some((aspect) => picked.has(aspect));
}

/** A test for the filters a person set. The card type and the cube's own limits are checked apart from this. */
export function matcher(
  { picks, slot, text, trait, keyword }: Filters,
  source: Source,
): (card: Card) => boolean {
  const { cube } = source;
  const chosen = new Set(cube.cards);
  const words = fold(text).split(/\s+/);
  const passes = (pick: ReadonlySet<string>, value: string) => !pick.size || pick.has(value);
  const stateOf = ({ id }: Card) => {
    if (chosen.has(id)) {
      return 'in';
    }
    return isOut(cube, id) ? 'cut' : 'maybe';
  };

  return (card) =>
    passes(picks.rarity, card.rarity) &&
    passes(picks.cost, card.cost === null ? '' : String(Math.min(card.cost, 8))) &&
    passes(picks.show, stateOf(card)) &&
    (!picks.set.size || card.printings.some((printing) => picks.set.has(printing.set))) &&
    (!trait || card.traits.includes(trait)) &&
    (!keyword || card.keywords.includes(keyword)) &&
    aspectsMatch(card, picks) &&
    (!slot || inSlot(card, slot, source)) &&
    words.every((word) => card.search.includes(word));
}
