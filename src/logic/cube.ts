// What a cube says about cards, and the changes a person can make to one. A change gives a new cube, never an edited one.
import type { Card, Cube, Goals, MainAspect, Side } from '../types.ts';
import { MAIN, SIDE, cardsOf } from './cards.ts';
import { MAX_COPIES } from './merge.ts';
import { isLarge } from './targets.ts';
import { without } from './text.ts';

// ---------- reading ----------
/** Cards ruled out of the cube are false until "Save choices" is pressed, then true, which hides them. */
export const isOut = (cube: Cube, id: string) => Object.hasOwn(cube.out, id);
export const isHidden = (cube: Cube, id: string) => cube.out[id] === true;
export const unsavedOut = (cube: Cube) => Object.values(cube.out).filter((hidden) => !hidden).length;
/** Whether a card is drafted from the packs. */
export const isPackCard = (cube: Cube, card: Card) => card.kind === 'main' || (card.kind === 'rareBase' && cube.rareBases);
export const isRemoval = (removal: Record<string, boolean>, card: Card) => card.kind === 'main' && (removal[card.id] ?? card.looksLikeRemoval);

/** How many of a card the cube has. */
export const countOf = (cube: Cube, id: string) => (!cube.cards.includes(id) ? 0 : cube.singleton ? 1 : cube.copies[id] ?? 1);
/** Every card in the cube, repeated for each copy of it. */
export const deckOf = (cube: Cube): Card[] => cardsOf(cube.singleton ? cube.cards : cube.cards.flatMap((id) => Array<string>(cube.copies[id] ?? 1).fill(id)));

/** Whichever side the cube has more of. */
function mainSide(cube: Cube): Side {
  const deck = deckOf(cube), count = (side: Side) => deck.filter((c) => c.col === side).length;
  return count('villainy') > count('heroism') ? 'villainy' : 'heroism';
}
/** The sides the cube allows: as picked, or else both at 8 players and one below that. */
export function sidesOf(cube: Cube): Side[] {
  const picked = cube.alignment ?? (isLarge(cube.goals) ? 'both' : mainSide(cube));
  return picked === 'both' ? SIDE : [picked];
}

// ---------- cards ----------
export const addCards = (cube: Cube, ids: string[]): Cube => ({ ...cube, cards: [...new Set([...cube.cards, ...ids])], out: without(cube.out, ids) });
export function removeCards(cube: Cube, ids: string[]): Cube {
  const drop = new Set(ids);
  return { ...cube, cards: cube.cards.filter((id) => !drop.has(id)), copies: without(cube.copies, ids) };
}
/** Sets how many of a card there are. None at all takes it out of the cube. */
export function withCount(cube: Cube, id: string, n: number): Cube {
  if (n < 1) return removeCards(cube, [id]);
  const next = addCards(cube, [id]);
  return { ...next, copies: { ...without(next.copies, [id]), ...(n > 1 ? { [id]: Math.min(MAX_COPIES, n) } : {}) } };
}
/** Adds another cube's cards. Without singleton mode their copies are added up. */
export function addDeck(cube: Cube, from: Cube): Cube {
  if (cube.singleton) return addCards(cube, from.cards);
  return from.cards.reduce((q, id) => withCount(q, id, countOf(cube, id) + countOf(from, id)), cube);
}
export const ruleOut = (cube: Cube, id: string): Cube => ({ ...removeCards(cube, [id]), out: { ...cube.out, [id]: false } });
export const bringBack = (cube: Cube, id: string): Cube => ({ ...cube, out: without(cube.out, [id]) });
export const toggleCard = (cube: Cube, id: string) => (cube.cards.includes(id) ? removeCards(cube, [id]) : addCards(cube, [id]));
/** Each click moves a card on: undecided, in the cube, ruled out, undecided again. */
export function cycleCard(cube: Cube, id: string): Cube {
  if (cube.cards.includes(id)) return ruleOut(cube, id);
  return isOut(cube, id) ? bringBack(cube, id) : addCards(cube, [id]);
}
/** Hides the cards that were ruled out. */
export const saveChoices = (cube: Cube): Cube => ({ ...cube, out: Object.fromEntries(Object.keys(cube.out).map((id) => [id, true])) });

// ---------- settings ----------
export function withGoals(cube: Cube, goals: Goals): Cube {
  const sides = sidesOf(cube);
  return { ...cube, goals, alignment: isLarge(goals) ? 'both' : sides.length === 1 ? sides[0] : mainSide(cube) };
}
/** Turns a side on or off, or gives null for the last one, which must stay on. */
export function toggleSide(cube: Cube, side: Side): Cube | null {
  const next = SIDE.filter((x) => sidesOf(cube).includes(x) !== (x === side));
  return next.length ? { ...cube, alignment: next.length > 1 ? 'both' : next[0] } : null;
}
/** Turns a primary aspect on or off, or gives null for the last one, which must stay on. */
export function toggleAspect(cube: Cube, aspect: MainAspect): Cube | null {
  const next = MAIN.filter((x) => cube.aspects.includes(x) !== (x === aspect));
  return next.length ? { ...cube, aspects: next } : null;
}
export const withTheme = (cube: Cube, theme: string, word: string): Cube => ({ ...cube, themes: { ...without(cube.themes, [theme]), ...(word ? { [theme]: word } : {}) } });
