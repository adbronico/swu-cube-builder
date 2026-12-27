// What a cube says about cards, and the changes a person can make to one. A change gives a new cube, never an edited one.
import type { Card, Cube, Draft, Goals, MainAspect, Side } from '../types.ts';
import { MAIN, SIDE, cardsOf, code, withPrinting } from './cards.ts';
import { MAX_COPIES } from './merge.ts';
import { goalsFor, isLarge, standardPlayers, withLeadersCounted } from './targets.ts';
import { without } from './text.ts';

// ---------- reading ----------
/** Cards ruled out of the cube are false until "Save choices" is pressed, then true, which hides them. */
export const isOut = (cube: Cube, id: string) => Object.hasOwn(cube.out, id);
export const isHidden = (cube: Cube, id: string) => cube.out[id] === true;
/** How many cards were ruled out, but not hidden yet. */
export const unsavedOut = (cube: Cube) =>
  Object.values(cube.out).filter((hidden) => !hidden).length;
/** Whether a card is drafted from the packs. */
export const isPackCard = (cube: Cube, card: Card) =>
  card.kind === 'main' || (card.kind === 'rareBase' && cube.rareBases);
/** Whether a card counts as removal: as the person said, or else judged from its text. */
export const isRemoval = (removal: Record<string, boolean>, card: Card) =>
  card.kind === 'main' && (removal[card.id] ?? card.looksLikeRemoval);

/** A card with the printing that the cube has of it. */
export const asInCube = (cube: Cube, card: Card): Card =>
  withPrinting(card, cube.printings[card.id]);
/** Each card in the cube once, with the printing that the cube has of it. */
export const cardsIn = (cube: Cube): Card[] =>
  cardsOf(cube.cards).map((card) => asInCube(cube, card));

/** How many of a card the cube has. */
export function countOf(cube: Cube, id: string): number {
  if (!cube.cards.includes(id)) {
    return 0;
  }
  return cube.singleton ? 1 : (cube.copies[id] ?? 1);
}
/** Every card in the cube, repeated for each copy of it. */
export function deckOf(cube: Cube): Card[] {
  if (cube.singleton) {
    return cardsOf(cube.cards);
  }
  const repeat = (id: string): string[] => Array(cube.copies[id] ?? 1).fill(id);
  return cardsOf(cube.cards.flatMap(repeat));
}

/** Whichever side the cube has more of. */
function mainSide(cube: Cube): Side {
  const deck = deckOf(cube);
  const count = (side: Side) => deck.filter((card) => card.col === side).length;
  return count('villainy') > count('heroism') ? 'villainy' : 'heroism';
}

/** The sides the cube allows: as picked, or else both at 8 players and one below that. */
export function sidesOf(cube: Cube): Side[] {
  const picked = cube.alignment ?? (isLarge(cube.goals) ? 'both' : mainSide(cube));
  return picked === 'both' ? SIDE : [picked];
}

/** Whether leaders take up part of the cube's total. Without a cap on leaders there is no telling how much. */
export const countsLeaders = (cube: Cube) => cube.draft.leadersInTotal && !cube.uncapLeaders;
/** The targets with the leaders taken out of the main one, for everything that is about the main deck alone. */
export function deckGoals(cube: Cube): Goals {
  const { leader, main } = cube.goals;
  return countsLeaders(cube) ? { leader, main: Math.max(0, main - leader) } : cube.goals;
}

// ---------- cards ----------
/** The printings that these cards are shown with, to add them to a cube. A card with only one needs no note of it. */
export const printingsOf = (cards: Card[]): Record<string, string> =>
  Object.fromEntries(
    cards.filter((card) => card.printings.length > 1).map((card) => [card.id, code(card.printing)]),
  );

/** Adds one of each. Cards that were ruled out no longer are, and cards that were in the cube keep their printing. */
export function addCards(cube: Cube, ids: string[], printings: Record<string, string> = {}): Cube {
  const had = new Set(cube.cards);
  const added = ids.filter((id) => !had.has(id) && Object.hasOwn(printings, id));
  return {
    ...cube,
    cards: [...new Set([...cube.cards, ...ids])],
    printings: {
      ...cube.printings,
      ...Object.fromEntries(added.map((id) => [id, printings[id]])),
    },
    out: without(cube.out, ids),
  };
}
export function removeCards(cube: Cube, ids: string[]): Cube {
  const drop = new Set(ids);
  return {
    ...cube,
    cards: cube.cards.filter((id) => !drop.has(id)),
    copies: without(cube.copies, ids),
    printings: without(cube.printings, ids),
  };
}
/** Sets how many of a card there are. None at all takes it out of the cube. */
export function withCount(
  cube: Cube,
  id: string,
  count: number,
  printings: Record<string, string> = {},
): Cube {
  if (count < 1) {
    return removeCards(cube, [id]);
  }
  const copies = without(cube.copies, [id]);
  if (count > 1) {
    copies[id] = Math.min(MAX_COPIES, count);
  }
  return { ...addCards(cube, [id], printings), copies };
}
/** Adds another cube's cards. Without singleton mode their copies are added up. */
export function addDeck(cube: Cube, from: Cube): Cube {
  if (cube.singleton) {
    return addCards(cube, from.cards, from.printings);
  }
  let next = cube;
  for (const id of from.cards) {
    next = withCount(next, id, countOf(cube, id) + countOf(from, id), from.printings);
  }
  return next;
}
/** Takes a card out of the cube and marks it as one that is not wanted. */
export const ruleOut = (cube: Cube, id: string): Cube => ({
  ...removeCards(cube, [id]),
  out: { ...cube.out, [id]: false },
});
/** A test for cards that are neither in the cube nor ruled out. */
export function isUndecided(cube: Cube): (id: string) => boolean {
  const chosen = new Set(cube.cards);
  return (id) => !chosen.has(id) && !isOut(cube, id);
}
/** Rules out the undecided ones of these cards. The others stay as they are, so no card leaves the cube by this. */
export function ruleOutUndecided(cube: Cube, ids: string[]): Cube {
  const undecided = ids.filter(isUndecided(cube));
  return {
    ...cube,
    out: { ...cube.out, ...Object.fromEntries(undecided.map((id) => [id, false])) },
  };
}
/** Takes back that a card was ruled out. */
export const bringBack = (cube: Cube, id: string): Cube => ({
  ...cube,
  out: without(cube.out, [id]),
});
/** Each click moves a card on: undecided, in the cube, ruled out, undecided again. */
export function cycleCard(cube: Cube, card: Card): Cube {
  const { id } = card;
  if (cube.cards.includes(id)) {
    return ruleOut(cube, id);
  }
  return isOut(cube, id) ? bringBack(cube, id) : addCards(cube, [id], printingsOf([card]));
}
/** Hides the cards that were ruled out. */
export const saveChoices = (cube: Cube): Cube => ({
  ...cube,
  out: Object.fromEntries(Object.keys(cube.out).map((id) => [id, true])),
});

// ---------- settings ----------
/** Sets the targets, and the alignment that suits them: a large cube has both sides, a smaller one has one. */
export function withGoals(cube: Cube, goals: Goals): Cube {
  if (isLarge(goals)) {
    return { ...cube, goals, alignment: 'both' };
  }
  const sides = sidesOf(cube);
  return { ...cube, goals, alignment: sides.length === 1 ? sides[0] : mainSide(cube) };
}
/** Sets how the cube is drafted. Standard targets change along, and a person's own stay. */
export function withDraft(cube: Cube, draft: Draft): Cube {
  const players = standardPlayers(cube.goals, cube.draft);
  return { ...cube, draft, goals: players ? goalsFor(players, draft) : cube.goals };
}
/** Takes the target for leaders away or gives it back. Without one, leaders cannot count in the total. */
export function withUncappedLeaders(cube: Cube, uncapLeaders: boolean): Cube {
  const next = { ...cube, uncapLeaders };
  return uncapLeaders && cube.draft.leadersInTotal
    ? withDraft(next, withLeadersCounted(cube.draft, false))
    : next;
}
/** The ones that are on after one of them was turned on or off, in their usual order. */
function toggled<T>(all: T[], on: T[], changed: T): T[] {
  return all.filter((item) => (item === changed ? !on.includes(item) : on.includes(item)));
}

/** Turns a side on or off, or gives null for the last one, which must stay on. */
export function toggleSide(cube: Cube, side: Side): Cube | null {
  const next = toggled(SIDE, sidesOf(cube), side);
  if (!next.length) {
    return null;
  }
  return { ...cube, alignment: next.length > 1 ? 'both' : next[0] };
}
/** Turns a primary aspect on or off, or gives null for the last one, which must stay on. */
export function toggleAspect(cube: Cube, aspect: MainAspect): Cube | null {
  const next = toggled(MAIN, cube.aspects, aspect);
  return next.length ? { ...cube, aspects: next } : null;
}
/** Sets the word for a theme. An empty one removes it. */
export function withTheme(cube: Cube, theme: string, word: string): Cube {
  const themes = without(cube.themes, [theme]);
  if (word) {
    themes[theme] = word;
  }
  return { ...cube, themes };
}
