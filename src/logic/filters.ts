// Which cards the list shows.
import type { Card, Cube, MainAspect, Side } from '../types.ts';
import { MAIN, SIDE, cards, withPrinting, type Order } from './cards.ts';
import { asInCube, isOut, isPackCard, isRemoval, sidesOf } from './cube.ts';
import { onlyPackagedIds, packagedIds } from './packages.ts';
import { synergyMatcher, type SynergyGroup } from './synergy.ts';
import { cap, mentions, phraseOf } from './text.ts';

/** What the filters look at besides the cards. */
export interface Source {
  cube: Cube;
  /** Corrections to which cards count as removal. */
  removal: Record<string, boolean>;
  synergyGroups?: SynergyGroup[];
}

export type ViewKey =
  | 'unit'
  | 'ground'
  | 'space'
  | 'upgrade'
  | 'event'
  | 'leader'
  | 'anyBase'
  | 'base'
  | 'rareBase'
  | 'all';
export const VIEWS: Record<ViewKey, { label: string; test: (card: Card) => boolean }> = {
  unit: { label: 'All units', test: (card) => card.type === 'unit' },
  ground: {
    label: 'Ground units',
    test: (card) => card.type === 'unit' && card.arena === 'ground',
  },
  space: { label: 'Space units', test: (card) => card.type === 'unit' && card.arena === 'space' },
  upgrade: { label: 'Upgrades', test: (card) => card.type === 'upgrade' },
  event: { label: 'Events', test: (card) => card.type === 'event' },
  leader: { label: 'Leaders', test: (card) => card.type === 'leader' },
  anyBase: { label: 'All bases', test: (card) => card.type === 'base' },
  base: { label: 'Common bases', test: (card) => card.kind === 'base' },
  rareBase: { label: 'Rare bases', test: (card) => card.kind === 'rareBase' },
  // Bases would be in the way here: there are many, and they all count as cost 0.
  all: { label: 'All', test: (card) => card.type !== 'base' },
};
export const VIEW_KEYS = Object.keys(VIEWS) as ViewKey[];

/** The filter buttons, by group. Within a group, any number can be on. */
export type PickGroup =
  | 'set'
  | 'show'
  | 'aspect'
  | 'outside'
  | 'mode'
  | 'cost'
  | 'rarity'
  | 'synergy'
  | 'keyword'
  | 'keywordMode';
type Picks = Record<PickGroup, ReadonlySet<string>>;
/** Groups where only one button can be on. */
const SINGLE: PickGroup[] = ['show', 'mode'];

export interface Filters {
  view: ViewKey;
  sort: Order;
  picks: Picks;
  /** The picked aspects that a card must have twice. */
  doubles: ReadonlySet<string>;
  /** A count in the cube panel whose cards are shown, as "kind:detail:detail". */
  slot: string | null;
  /** Whether opening the slot turned "Undecided" off. Closing the slot turns it on again. */
  slotLiftedUndecided: boolean;
  text: string;
  trait: string;
}

const none: ReadonlySet<string> = new Set();
/** Only undecided cards are shown, and they must have every aspect and keyword picked, until the person turns that off. */
const startPicks: Picks = {
  set: none,
  show: new Set(['maybe']),
  aspect: none,
  outside: none,
  mode: new Set(['all']),
  cost: none,
  rarity: none,
  synergy: none,
  keyword: none,
  keywordMode: new Set(['all']),
};
export const NO_FILTERS: Filters = {
  view: 'ground',
  sort: 'aspect',
  picks: startPicks,
  doubles: none,
  slot: null,
  slotLiftedUndecided: false,
  text: '',
  trait: '',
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

/**
 * Whether asking for this aspect twice would show a card that has it twice, with the card type and the other filters
 * as they are. Only the primary aspects come in doubles.
 */
export function canDouble(filters: Filters, aspect: string, source: Source): boolean {
  const { cube } = source;
  const once = filters.picks.aspect.has(aspect) ? filters : togglePick(filters, 'aspect', aspect);
  const twice = { ...once, doubles: new Set([...once.doubles, aspect]) };
  const limits = limitsOf(twice, cube);
  const matches = matcher(twice, source);
  // Without a "Show" button on, a card that was just ruled out is still in the list, but no longer worth asking for.
  const isWanted = showTest(twice, cube) ?? ((card: Card) => !isOut(cube, card.id));

  return cards.some(
    (card) =>
      card.aspects.filter((own) => own === aspect).length > 1 &&
      isInView(card, twice.view, twice.slot) &&
      isWanted(card) &&
      fitsCube(card, limits) &&
      matches(card),
  );
}

/** How many times cards must have an aspect, or 0 when it is not picked. */
export function timesPicked({ picks, doubles }: Filters, aspect: string): number {
  if (!picks.aspect.has(aspect)) {
    return 0;
  }
  return doubles.has(aspect) ? 2 : 1;
}

/** Goes from off to once, then to twice if that would show a card, then back to off. */
export function cycleAspect(filters: Filters, aspect: string, source: Source): Filters {
  if (timesPicked(filters, aspect) === 1 && canDouble(filters, aspect, source)) {
    return { ...filters, doubles: new Set([...filters.doubles, aspect]) };
  }
  const doubles = new Set([...filters.doubles].filter((double) => double !== aspect));
  return togglePick({ ...filters, doubles }, 'aspect', aspect);
}

// ---------- slots ----------
/** Whether a deck of these primary aspects and this side could play the card on-aspect. */
export const onAspect = (card: Card, mains: string[], side: string) =>
  card.aspects.every((aspect) => aspect === side || mains.includes(aspect));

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
  return mentions(card.rules, word);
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
    case 'ground':
    case 'space':
    case 'event':
    case 'upgrade':
      // Without an aspect, it counts every card of the type.
      return VIEWS[kind].test(card) && (!first || card.row === first);
    case 'removal':
      return isRemoval(removal, card);
    case 'theme':
      return fitsTheme(card, first, cube);
    default:
      return false;
  }
}

/** Stops showing only a slot's cards. */
export function closeSlot(filters: Filters): Filters {
  const { picks, slotLiftedUndecided } = filters;
  const show = slotLiftedUndecided && !picks.show.size ? startPicks.show : picks.show;
  return { ...filters, slot: null, slotLiftedUndecided: false, picks: { ...picks, show } };
}

/**
 * Shows a slot's cards, or closes the slot if they were already shown. The count is of cards in the cube, which
 * "Undecided" would hide, so that is off while the slot is open.
 */
export function toggleSlot(filters: Filters, slot: string): Filters {
  if (filters.slot === slot) {
    return closeSlot(filters);
  }
  const { picks } = filters;
  const hidesCube = picks.show.has('maybe');
  const [kind] = slot.split(':');
  const view = VIEW_KEYS.find((key) => key === kind) ?? 'all';
  return {
    ...filters,
    slot,
    view,
    slotLiftedUndecided: hidesCube || filters.slotLiftedUndecided,
    picks: { ...picks, show: hidesCube ? none : picks.show },
  };
}

/** Switches to another card type. The slot stays if it has cards of that type. */
export function withView(filters: Filters, view: ViewKey, source: Source): Filters {
  const { slot } = filters;
  const keepsSlot =
    slot && cards.some((card) => VIEWS[view].test(card) && inSlot(card, slot, source));
  return { ...(keepsSlot ? filters : closeSlot(filters)), view };
}

/** Whether a card is of this type. A slot's cards are all under "All", even the rare bases in a count of pack cards. */
export const isInView = (card: Card, view: ViewKey, slot: string | null): boolean =>
  VIEWS[view].test(card) || (view === 'all' && slot !== null);

// ---------- the cube's own limits ----------
export interface Limits {
  /** The only side shown, or null for both. */
  side: Side | null;
  /** The primary aspects shown. */
  mains: MainAspect[];
}

/** What the list is limited to by the cube's alignment and aspects. Asking for something outside them lifts that limit. */
export function limitsOf({ picks, slot }: Filters, cube: Cube): Limits {
  if (picks.outside.size > 0 || showsDecided(picks)) {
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
  const closed = closeSlot(filters);
  const without = (picked: ReadonlySet<string>) =>
    new Set([...picked].filter((aspect) => !aspects.includes(aspect)));
  return {
    ...closed,
    doubles: without(closed.doubles),
    picks: { ...closed.picks, outside: none, aspect: without(closed.picks.aspect) },
  };
}

// ---------- matching ----------
/** Whether a card has the aspects that were picked. */
export function aspectsMatch(card: Card, filters: Filters): boolean {
  const { picks } = filters;
  // "Multi-aspect" is asked for on top of the other aspects, so that it also works with "Only these".
  if (picks.aspect.has('multi') && card.row !== 'multi') {
    return false;
  }
  const picked = new Set([...picks.aspect].filter((aspect) => aspect !== 'multi'));
  if (!picked.size) {
    return true;
  }
  const own: string[] = card.aspects.length ? card.aspects : ['none'];
  const hasEnough = (aspect: string) =>
    own.filter((other) => other === aspect).length >= timesPicked(filters, aspect);
  if (picks.mode.has('all')) {
    return [...picked].every(hasEnough);
  }
  if (picks.mode.has('only')) {
    return own.every((aspect) => picked.has(aspect) && hasEnough(aspect));
  }
  return [...picked].some(hasEnough);
}

/** Whether a card has the keywords that were picked: all of them, or at least one if "Has all" is off. */
function keywordsMatch(card: Card, { picks }: Filters): boolean {
  const picked = [...picks.keyword];
  const has = (keyword: string) =>
    keyword === 'any' ? card.keywords.length > 0 : card.keywords.includes(keyword);
  return picks.keywordMode.has('all') ? picked.every(has) : !picked.length || picked.some(has);
}

/** What was decided about a card: it is in the packs, only with a leader, ruled out ("cut"), or none of these. */
export type Choice = 'in' | 'packaged' | 'cut' | 'maybe';

/** Gives what was decided about each card. */
export function choiceReader(cube: Cube): (card: Card) => Choice {
  const inPacks = new Set(cube.cards);
  const packaged = onlyPackagedIds(cube);
  return ({ id }) => {
    if (inPacks.has(id)) {
      return 'in';
    }
    if (packaged.has(id)) {
      return 'packaged';
    }
    return isOut(cube, id) ? 'cut' : 'maybe';
  };
}

/**
 * A test for the "Show" button that is on, or null if none is. Without singleton, a card that comes with a leader can be
 * in the packs or undecided as well, so "With leader" looks at the packages themselves.
 */
export function showTest({ picks }: Filters, cube: Cube): ((card: Card) => boolean) | null {
  const { show } = picks;
  if (!show.size) {
    return null;
  }
  const choiceOf = choiceReader(cube);
  const packaged = packagedIds(cube);
  return (card) => show.has(choiceOf(card)) || (show.has('packaged') && packaged.has(card.id));
}
/** Whether the "Show" button that is on asks for cards that something was decided about. */
export const showsDecided = ({ show }: Filters['picks']) => show.size > 0 && !show.has('maybe');

/** A test for cards that have this text, as one phrase, in their name, text or traits. */
export function finder(text: string): (card: Card) => boolean {
  const phrase = phraseOf(text);
  return (card) => card.search.includes(phrase);
}

/** The card as the list shows it: with the cube's own printing, or else the newest one from the picked sets. */
export function asListed(card: Card, { picks }: Filters, cube: Cube): Card {
  if (cube.cards.includes(card.id)) {
    return asInCube(cube, card);
  }
  return picks.set.size
    ? withPrinting(
        card,
        card.printings.findLast((printing) => picks.set.has(printing.set)),
      )
    : card;
}

/**
 * A test for the filters a person set. The card type, the "Show" buttons and the cube's own limits are checked apart
 * from this, to tell how many cards those hold back.
 */
export function matcher(filters: Filters, source: Source): (card: Card) => boolean {
  const { picks, slot, text, trait } = filters;
  const hasWords = finder(text);
  const isInGroup = synergyMatcher(source.synergyGroups ?? [], picks.synergy);
  const chosen = new Set(source.cube.cards);
  /** Once a card is in the cube, it only belongs to the set of the printing that was added. */
  const isInSets = (card: Card) =>
    chosen.has(card.id)
      ? picks.set.has(asInCube(source.cube, card).printing.set)
      : card.printings.some((printing) => picks.set.has(printing.set));
  const passes = (pick: ReadonlySet<string>, value: string) => !pick.size || pick.has(value);

  return (card) =>
    passes(picks.rarity, card.rarity) &&
    passes(picks.cost, card.cost === null ? '' : String(Math.min(card.cost, 8))) &&
    (!picks.set.size || isInSets(card)) &&
    (!trait || card.traits.includes(trait)) &&
    keywordsMatch(card, filters) &&
    isInGroup(card) &&
    aspectsMatch(card, filters) &&
    (!slot || inSlot(card, slot, source)) &&
    hasWords(card);
}
