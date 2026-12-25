// The list of cards in the middle of the page: what is in it, and where in it you are.
import type { Card, Cube } from '../types.ts';
import { MAIN, SIDE, cards, sorter } from './cards.ts';
import { isHidden, sidesOf } from './cube.ts';
import { VIEWS, VIEW_KEYS, dropOverrides, fitsCube, limitsOf, matcher, type Filters, type Limits, type Source, type ViewKey } from './filters.ts';
import { same } from './merge.ts';

export interface CardList {
  filters: Filters;
  source: Source;
  limits: Limits;
  /** Every card in the list, in order. */
  shown: Card[];
  /** How many cards each card type would show. */
  counts: Record<ViewKey, number>;
  /** Cards that match, but are not shown because the cube does not use them, or because they were ruled out. */
  outside: number;
  putAway: number;
  /** The position of a card on the current page. Unlike a page number, it stays right when the page size changes. */
  at: number;
}

/** Makes the list from its start. */
export function makeList(filters: Filters, source: Source): CardList {
  const limits = limitsOf(filters, source.cube), { test } = VIEWS[filters.view], showsOut = filters.picks.show.has('cut');
  const found = cards.filter(matcher(filters, source)), allowed = found.filter((c) => fitsCube(c, limits));
  const hits = allowed.filter((c) => showsOut || !isHidden(source.cube, c.id));
  const count = (list: Card[]) => list.filter(test).length;
  return {
    filters, source, limits,
    shown: hits.filter(test).sort(sorter(filters.sort)),
    counts: Object.fromEntries(VIEW_KEYS.map((key) => [key, hits.filter(VIEWS[key].test).length])) as Record<ViewKey, number>,
    outside: count(found) - count(allowed),
    putAway: count(allowed) - count(hits),
    at: 0,
  };
}

/** Makes the list again without losing your place: at the first card, from this page on, that is still in it. */
function remakeInPlace(old: CardList, source: Source, pageSize: number): CardList {
  const list = makeList(old.filters, source), rest = old.shown.slice(Math.floor(old.at / pageSize) * pageSize);
  const position = new Map(list.shown.map((c, i) => [c.id, i])), next = rest.find((c) => position.has(c.id));
  return { ...list, at: next ? position.get(next.id)! : Math.max(0, list.shown.length - 1) };
}

const hiddenIn = (cube: Cube) => Object.keys(cube.out).filter((id) => isHidden(cube, id)).sort();

/** Brings the list up to date after a change to the cube. Picking a card changes nothing in it, so that no card moves under the pointer. */
export function followCube(old: CardList, source: Source, pageSize: number): CardList {
  const before = old.source.cube, now = source.cube;
  if (before.id !== now.id) return remakeInPlace(old, source, pageSize);

  let { filters } = old;
  // A newly picked alignment or aspect replaces any filter that was overriding the old one.
  if (before.alignment !== now.alignment && !same(sidesOf(before), sidesOf(now))) filters = dropOverrides(filters, SIDE);
  if (!same(before.aspects, now.aspects)) filters = dropOverrides(filters, MAIN.filter((a) => !now.aspects.includes(a)));
  const [kind, theme] = filters.slot?.split(':') ?? [];
  if (kind === 'theme' && before.themes[theme] !== now.themes[theme]) filters = { ...filters, slot: now.themes[theme] ? filters.slot : null };
  const themeChanged = kind === 'theme' && before.themes[theme] !== now.themes[theme];
  if (filters !== old.filters || themeChanged || !same(limitsOf(filters, now), old.limits)) return makeList(filters, source);

  // Ruled-out cards were hidden, rare bases moved between the packs and the pool, or that was undone.
  if (!same(hiddenIn(before), hiddenIn(now)) || before.rareBases !== now.rareBases) return remakeInPlace(old, source, pageSize);
  return { ...old, source };
}
