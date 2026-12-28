// The list of cards in the middle of the page: what is in it, and where in it you are.
import type { Card, Cube } from '../types.ts';
import { MAIN, SIDE, cards, sorter } from './cards.ts';
import { isHidden, sidesOf } from './cube.ts';
import {
  VIEW_KEYS,
  asListed,
  choiceReader,
  closeSlot,
  dropOverrides,
  fitsCube,
  isInView,
  limitsOf,
  matcher,
  showTest,
  showsDecided,
  type Filters,
  type Limits,
  type Source,
  type ViewKey,
} from './filters.ts';
import { same } from './merge.ts';
import { pageAt, pageStarts, type PageRoom } from './pages.ts';

export interface CardList {
  filters: Filters;
  source: Source;
  limits: Limits;
  /** Every card in the list, in order. */
  shown: Card[];
  /** How many cards each card type would show. */
  counts: Record<ViewKey, number>;
  /** How many cards match, but are not shown because the cube does not use their aspects. */
  outside: number;
  /** How many cards match, but are not shown because they were ruled out. */
  putAway: number;
  /** How many cards match, but are not shown because they are in the cube already. */
  inCube: number;
  /** How many cards match, but are not shown because they come with a leader. */
  withLeaders: number;
  /** The position of a card on the current page. Unlike a page number, it stays right when the page size changes. */
  at: number;
}

/** Makes the list from its start. */
export function makeList(filters: Filters, source: Source): CardList {
  const limits = limitsOf(filters, source.cube);
  const { view, slot } = filters;
  const isOfType = (card: Card) => isInView(card, view, slot);
  const choiceOf = choiceReader(source.cube);
  const isShown =
    showTest(filters, source.cube) ?? ((card: Card) => !isHidden(source.cube, card.id));

  // What the "Show" buttons and the cube's limits hold back is counted, to tell the person when the list is empty.
  const found = cards.filter(matcher(filters, source));
  const allowed = found.filter((card) => fitsCube(card, limits));
  const hits = allowed.filter(isShown);
  const count = (list: Card[]) => list.filter(isOfType).length;
  const heldBack = showsDecided(filters.picks) ? [] : allowed.filter((card) => !isShown(card));

  return {
    filters,
    source,
    limits,
    shown: hits
      .filter(isOfType)
      .map((card) => asListed(card, filters, source.cube))
      .sort(sorter(filters.sort)),
    counts: Object.fromEntries(
      VIEW_KEYS.map((key) => [key, hits.filter((card) => isInView(card, key, slot)).length]),
    ) as Record<ViewKey, number>,
    outside: count(found.filter(isShown)) - count(hits),
    putAway: count(heldBack.filter((card) => choiceOf(card) === 'cut')),
    inCube: count(heldBack.filter((card) => choiceOf(card) === 'in')),
    withLeaders: count(heldBack.filter((card) => choiceOf(card) === 'packaged')),
    at: 0,
  };
}

/** Makes the list again without losing your place: at the first card, from this page on, that is still in it. */
export function remakeInPlace(old: CardList, source: Source, room: PageRoom): CardList {
  const list = makeList(old.filters, source);
  const starts = pageStarts(old.shown, room);
  const pageStart = starts[pageAt(starts, old.at)];
  const positions = new Map(list.shown.map((card, index) => [card.id, index]));
  const next = old.shown.slice(pageStart).find((card) => positions.has(card.id));
  const last = Math.max(0, list.shown.length - 1);
  return { ...list, at: next ? positions.get(next.id)! : last };
}

const hiddenIn = (cube: Cube) =>
  Object.keys(cube.out)
    .filter((id) => isHidden(cube, id))
    .sort();

/**
 * Brings the list up to date after a change to the cube. Picking a card changes nothing in it, so that no card moves
 * under the pointer.
 */
export function followCube(old: CardList, source: Source, room: PageRoom): CardList {
  const before = old.source.cube;
  const now = source.cube;
  if (before.id !== now.id) {
    return remakeInPlace(old, source, room);
  }

  let { filters } = old;
  // A newly picked alignment or aspect replaces any filter that was overriding the old one.
  if (before.alignment !== now.alignment && !same(sidesOf(before), sidesOf(now))) {
    filters = dropOverrides(filters, SIDE);
  }
  if (!same(before.aspects, now.aspects)) {
    const unused = MAIN.filter((aspect) => !now.aspects.includes(aspect));
    filters = dropOverrides(filters, unused);
  }

  // The list may show the cards of a theme, whose word was just changed or removed.
  const [kind, theme] = filters.slot?.split(':') ?? [];
  const themeChanged = kind === 'theme' && before.themes[theme] !== now.themes[theme];
  if (themeChanged && !now.themes[theme]) {
    filters = closeSlot(filters);
  }

  if (filters !== old.filters || themeChanged || !same(limitsOf(filters, now), old.limits)) {
    return makeList(filters, source);
  }

  // An editor changed the open groups, or they were just loaded.
  if (filters.picks.synergy.size && old.source.synergyGroups !== source.synergyGroups) {
    return remakeInPlace(old, source, room);
  }

  // Ruled-out cards were hidden, rare bases moved between the packs and the pool, or that was undone.
  if (!same(hiddenIn(before), hiddenIn(now)) || before.rareBases !== now.rareBases) {
    return remakeInPlace(old, source, room);
  }
  return { ...old, source };
}
