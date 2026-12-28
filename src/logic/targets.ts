// How many cards of each sort a cube should have. Only arithmetic: nothing here reads or changes a cube.
import type { Draft, Goals, MainAspect, Row, Side } from '../types.ts';
import { MAIN, SIDE } from './cards.ts';

// Bases have no target: they are a shared pool of any size.
const LEADERS_PER_PLAYER = 4;
/** How many leaders each player is dealt, before the packs. */
export const LEADERS_DEALT = 3;
/** The numbers of players that the page has targets ready for. */
export const PLAYER_COUNTS = [2, 4, 8];

/** What a new cube starts with. */
export const STANDARD_DRAFT: Draft = { packs: 3, size: 15, leadersInTotal: false };
/** The same number of cards for each player, with three leaders among them. */
const LEADERS_COUNTED: Draft = { packs: 3, size: 14, leadersInTotal: true };
const SMALL_PACKS: Draft = { packs: 5, size: 9, leadersInTotal: false };
/** The ready-made choices, the usual one first. All of them come to 45 cards for each player. */
export const draftChoices = (leadersInTotal: boolean): Draft[] =>
  leadersInTotal ? [LEADERS_COUNTED] : [STANDARD_DRAFT, SMALL_PACKS];

export const isSameDraft = (a: Draft, b: Draft) =>
  a.packs === b.packs && a.size === b.size && a.leadersInTotal === b.leadersInTotal;

/** Counts leaders in the total or not. Ready-made packs change to ones that suit that, and a person's own stay. */
export function withLeadersCounted(draft: Draft, leadersInTotal: boolean): Draft {
  const isReadyMade = draftChoices(draft.leadersInTotal).some((choice) =>
    isSameDraft(choice, draft),
  );
  return isReadyMade ? draftChoices(leadersInTotal)[0] : { ...draft, leadersInTotal };
}

/** How many cards of the main target each player drafts. */
const cardsPerPlayer = ({ packs, size, leadersInTotal }: Draft) =>
  packs * size + (leadersInTotal ? LEADERS_DEALT : 0);

/** How many packs these cards fill, and how many players can draft with them. */
export function seatsFor({ packs, size }: Draft, leaders: number, packCards: number) {
  const filledPacks = Math.floor(packCards / size);
  const players = Math.floor(Math.min(leaders / LEADERS_DEALT, filledPacks / packs));
  return { filledPacks, players };
}

/** The targets for exactly one draft. Leaders that come on top of the total have some to spare. */
export const goalsFor = (players: number, draft: Draft): Goals => ({
  leader: players * (draft.leadersInTotal ? LEADERS_DEALT : LEADERS_PER_PLAYER),
  main: players * cardsPerPlayer(draft),
});

/** How many players the targets are the standard ones for, or null if a person chose their own. */
export function standardPlayers(goals: Goals, draft: Draft): number | null {
  const players = goals.main / cardsPerPlayer(draft);
  const isStandard =
    players >= 1 && Number.isInteger(players) && goals.leader === goalsFor(players, draft).leader;
  return isStandard ? players : null;
}

const LARGE_CUBE = 360;
/** Whether a cube is for about eight players or more. */
export const isLarge = (goals: Goals) => goals.main >= LARGE_CUBE;
/** The packs of a cube from before people could choose them. Never change this: old cubes and links rely on it. */
export const draftBeforeChoice = (goals: Goals): Draft =>
  isLarge(goals) ? STANDARD_DRAFT : SMALL_PACKS;

// The guidelines are written for 4 players and 180 main deck cards, and scale with the main deck target.
const GUIDE = {
  size: 180,
  primary: { aligned: 26, neutral: 14 }, // for each of the four primary aspects
  none: { aligned: 14, neutral: 6 },
  mix: { unit: [120], space: [40], removal: [18, 27] },
  theme: [12, 15],
};
const scale = (goals: Goals, count: number) => Math.round((count * goals.main) / GUIDE.size);

/** Every pair of primary aspects, and a theme for each pair in each alignment. */
export const PAIRS = MAIN.flatMap((aspect, index) =>
  MAIN.slice(index + 1).map((other) => `${aspect}|${other}`),
);
export const THEMES = SIDE.flatMap((side) => PAIRS.map((pair) => `${pair}|${side}`));

/** The main deck's four parts, for all aspects together, as whole numbers that add up to the target. */
function mainParts(goals: Goals) {
  const { primary, none } = GUIDE;
  const aligned = MAIN.length * primary.aligned;
  const neutral = MAIN.length * primary.neutral;
  // Where each part ends. Rounding these, rather than the parts themselves, makes the parts add up.
  const ends = [
    scale(goals, aligned),
    scale(goals, aligned + neutral),
    scale(goals, aligned + neutral + none.aligned),
  ];
  return {
    primary: { aligned: ends[0], neutral: ends[1] - ends[0] },
    none: { aligned: ends[2] - ends[1], neutral: goals.main - ends[2] },
  };
}

/** One aspect's part of a whole number that is split over the aspects in use. The parts always add up to the total. */
export function shareOf<T>(total: number, aspects: T[], aspect: T): number {
  const index = aspects.indexOf(aspect);
  if (index < 0) {
    return 0;
  }
  // Where this aspect's part of the total starts and ends. Each part starts where the one before it ended.
  const start = Math.round((total * index) / aspects.length);
  const end = Math.round((total * (index + 1)) / aspects.length);
  return end - start;
}

/**
 * The main deck targets for one row of the aspect table, or null if the row has none. The four aspects' cards are
 * split over the ones in use, so with two of them each target doubles. With both sides on, they share the aligned cards.
 */
export function rowGoals(goals: Goals, row: Row, aspects: MainAspect[], sides: Side[]) {
  if (row === 'multi') {
    return null;
  }
  const parts = mainParts(goals);
  const part = (kind: 'aligned' | 'neutral') =>
    row === 'none' ? parts.none[kind] : shareOf(parts.primary[kind], aspects, row);
  const aligned = part('aligned');
  const neutral = part('neutral');
  const side = (name: Side) => (sides.includes(name) ? shareOf(aligned, sides, name) : 0);
  return {
    heroism: side('heroism'),
    villainy: side('villainy'),
    neutral,
    total: aligned + neutral,
  };
}

/** The range for a part of the card mix: [low] or [low, high]. */
export const mixGoals = (goals: Goals, kind: keyof typeof GUIDE.mix) =>
  GUIDE.mix[kind].map((count) => scale(goals, count));

/** A theme shrinks with a small cube, but stays the same size in a bigger one. */
export const themeGoals = (goals: Goals) =>
  GUIDE.theme.map((count) => Math.round(count * Math.min(1, goals.main / GUIDE.size)));

/** How many cards a deck of two primary aspects and one side should be able to play. */
export function onAspectGoal(goals: Goals, aspects: MainAspect[], sides: Side[]): number {
  const { primary, none } = GUIDE;
  const deckAspects = Math.min(2, aspects.length);
  const growth = MAIN.length / aspects.length; // with fewer aspects in the cube, each has more cards
  const perAspect = growth * (primary.neutral + primary.aligned / sides.length);
  const withoutAspect = none.neutral + none.aligned / sides.length;
  return scale(goals, deckAspects * perAspect + withoutAspect);
}
