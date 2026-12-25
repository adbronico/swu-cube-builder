// How many cards of each sort a cube should have. Only arithmetic: nothing here reads or changes a cube.
import type { Goals, MainAspect, Row, Side } from '../types.ts';
import { MAIN, SIDE } from './cards.ts';

// Bases have no target: they are a shared pool of any size.
const PICKS_PER_PLAYER = 45;
const LEADERS_PER_PLAYER = 4;
/** How many of those leaders each player is dealt. */
export const LEADERS_DEALT = 3;
export const goalsFor = (players: number): Goals => ({
  leader: LEADERS_PER_PLAYER * players,
  main: PICKS_PER_PLAYER * players,
});

/** Whether a cube is for eight players or more. */
export const isLarge = (goals: Goals) => goals.main >= goalsFor(8).main;
/** Packs per player, and cards per pack. */
export const draftFormat = (goals: Goals) =>
  isLarge(goals) ? { packs: 3, size: 15 } : { packs: 5, size: 9 };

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
