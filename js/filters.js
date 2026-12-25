// Which cards the list shows.
import { MAIN, SIDE, cards } from './cards.js';
import { cube, inCube, isHidden, isOut, isPackCard, isRemoval, primaries, sides } from './store.js';
import { cap, fold } from './util.js';

export const VIEWS = {
  ground: { label: 'Ground units', test: (c) => c.type === 'unit' && c.arena === 'ground' },
  space: { label: 'Space units', test: (c) => c.type === 'unit' && c.arena === 'space' },
  upgrade: { label: 'Upgrades', test: (c) => c.type === 'upgrade' },
  event: { label: 'Events', test: (c) => c.type === 'event' },
  leader: { label: 'Leaders', test: (c) => c.type === 'leader' },
  base: { label: 'Common bases', test: (c) => c.kind === 'base' },
  rareBase: { label: 'Rare bases', test: (c) => c.kind === 'rareBase' },
  all: { label: 'All', test: () => true },
};

const noPicks = () => ({ set: new Set(), show: new Set(), aspect: new Set(), outside: new Set(), mode: new Set(), cost: new Set(), rarity: new Set() });
export const filters = { view: 'ground', sort: 'aspect', picks: noPicks(), slot: null, text: '', trait: '', keyword: '' };
/** Clears everything but the card type and the order. */
export const clearFilters = () => Object.assign(filters, { picks: noPicks(), slot: null, text: '', trait: '', keyword: '' });

// ---------- slots ----------
/** Whether a deck of these primary aspects and this side could play the card on-aspect. */
export const onAspect = (card, mains, side) => card.aspects.every((a) => a === side || mains.includes(a));

/** A card fits a pair's theme if it has or mentions the trait, keyword or word, and that pair could play it. */
function fitsTheme(card, theme) {
  const [a, b, side] = theme.split('|'), word = (cube().themes[theme] ?? '').trim().toLowerCase();
  if (!word || card.kind !== 'main' || !onAspect(card, [a, b], side)) return false;
  if (card.traits.includes(word) || card.keywords.includes(word) || card.title.toLowerCase().includes(word)) return true;
  const literal = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z])${literal}s?(?![a-z])`).test(card.rules);
}

// What each count in the cube panel stands for, so that clicking one can show its cards. Written as "kind:detail:detail".
const SLOTS = {
  main: (c, row, col) => isPackCard(c) && c.row === row && c.col === col,
  leader: (c, row, col) => c.type === 'leader' && c.row === row && c.col === col,
  base: (c, row) => c.kind === 'base' && c.row === row,
  rareBase: (c, row) => c.kind === 'rareBase' && c.row === row,
  unit: (c) => c.type === 'unit',
  space: (c) => c.type === 'unit' && c.arena === 'space',
  removal: isRemoval,
  theme: fitsTheme,
};
export function inSlot(card, slot) {
  const [kind, ...details] = slot.split(':');
  return SLOTS[kind](card, ...details);
}

export function toggleSlot(slot) {
  filters.slot = filters.slot === slot ? null : slot;
  if (!filters.slot) return;
  const [kind] = slot.split(':');
  filters.view = kind in VIEWS ? kind : 'all';
}
export function setView(view) {
  filters.view = view;
  if (filters.slot && !cards.some((c) => VIEWS[view].test(c) && inSlot(c, filters.slot))) filters.slot = null;
}

// ---------- the cube's own limits ----------
/** What the list is limited to by the cube's alignment and aspects. Asking for something outside them lifts that limit. */
export function limits() {
  const { picks, slot } = filters;
  const lifted = picks.outside.size || picks.show.has('in') || picks.show.has('cut');
  const outside = MAIN.filter((a) => !primaries().includes(a)), inSlotName = slot?.split(/[:|]/) ?? [];
  return {
    side: lifted || slot || SIDE.some((a) => picks.aspect.has(a)) || sides().length > 1 ? null : sides()[0],
    mains: lifted || outside.some((a) => picks.aspect.has(a) || inSlotName.includes(a)) ? MAIN : primaries(),
  };
}
/** Leaders must be of the side shown. Other cards only must not be of the opposite one. None may need an aspect left out. */
export function fitsCube(card, { side, mains }) {
  const sideFits = !side || card.col === side || (card.col === 'neutral' && card.type !== 'leader');
  return sideFits && card.aspects.every((a) => !MAIN.includes(a) || mains.includes(a));
}
export const limitNames = ({ side, mains }) => [...(mains.length < MAIN.length ? mains : []), ...(side ? [side] : [])].map(cap);

/** Drops the filters that would override the limits, after the cube's alignment or aspects were changed. */
export function dropOverrides(aspects) {
  filters.slot = null;
  filters.picks.outside.clear();
  for (const a of aspects) filters.picks.aspect.delete(a);
}

export const isPutAway = (card) => isHidden(card.id) && !filters.picks.show.has('cut');

// ---------- matching ----------
function aspectsMatch(card) {
  const { aspect, mode } = filters.picks;
  if (!aspect.size) return true;
  const own = card.aspects.length ? card.aspects : ['none'];
  if (mode.has('all')) return [...aspect].every((a) => own.includes(a));
  return mode.has('only') ? own.every((a) => aspect.has(a)) : own.some((a) => aspect.has(a));
}

/** Whether a card passes the filters a person set. The card type and the cube's own limits are checked apart from this. */
export function matches(card) {
  const { picks, slot, text, trait, keyword } = filters;
  const passes = (pick, value) => !pick.size || pick.has(value);
  return passes(picks.rarity, card.rarity)
    && passes(picks.cost, card.cost === null ? '' : String(Math.min(card.cost, 8)))
    && passes(picks.show, inCube(card.id) ? 'in' : isOut(card.id) ? 'cut' : 'maybe')
    && (!picks.set.size || card.printings.some((p) => picks.set.has(p.set)))
    && (!trait || card.traits.includes(trait))
    && (!keyword || card.keywords.includes(keyword))
    && aspectsMatch(card)
    && (!slot || inSlot(card, slot))
    && fold(text).split(/\s+/).every((word) => card.search.includes(word));
}
