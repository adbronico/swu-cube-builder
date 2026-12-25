// How many cards of each sort a cube should have. Only arithmetic: nothing here reads or changes a cube.
import type { Goals, MainAspect, Row, Side } from '../types.ts';
import { MAIN, SIDE } from './cards.ts';

// Per player: 45 picks, and 4 leaders of which 3 are dealt out. Bases are a shared pool of any size.
const PICKS = 45;
export const LEADERS_DEALT = 3;
export const goalsFor = (players: number): Goals => ({ leader: 4 * players, main: PICKS * players });

export const isLarge = (goals: Goals) => goals.main >= goalsFor(8).main;
/** Packs per player, and cards per pack. */
export const draftFormat = (goals: Goals) => (isLarge(goals) ? { packs: 3, size: 15 } : { packs: 5, size: 9 });

// The guidelines are written for 4 players and 180 main deck cards, and scale with the main deck target.
const GUIDE = {
  size: 180,
  primary: { aligned: 26, neutral: 14 }, // for each of the four primary aspects
  none: { aligned: 14, neutral: 6 },
  mix: { unit: [120], space: [40], removal: [18, 27] },
  theme: [12, 15],
};
const scale = (goals: Goals, n: number) => Math.round(n * goals.main / GUIDE.size);

/** Every pair of primary aspects, and a theme for each pair in each alignment. */
export const PAIRS = MAIN.flatMap((a, i) => MAIN.slice(i + 1).map((b) => `${a}|${b}`));
export const THEMES = SIDE.flatMap((side) => PAIRS.map((pair) => `${pair}|${side}`));

/** One aspect's part of a total that is split over the aspects in use. The parts always add up to the total. */
export function shareOf<T>(total: number, aspects: T[], aspect: T): number {
  const i = aspects.indexOf(aspect);
  if (i < 0) return 0;
  return Math.round(total * (i + 1) / aspects.length) - Math.round(total * i / aspects.length);
}

/**
 * The main deck targets for one row of the aspect table, or null if the row has none. The four aspects' cards are
 * split over the ones in use, so with two of them each target doubles. With both sides on, they share the aligned cards.
 */
export function rowGoals(goals: Goals, row: Row, aspects: MainAspect[], sides: Side[]) {
  if (row === 'multi') return null;
  const all = (kind: 'aligned' | 'neutral') => MAIN.length * GUIDE.primary[kind] * goals.main / GUIDE.size;
  const part = (kind: 'aligned' | 'neutral') => (row === 'none' ? scale(goals, GUIDE.none[kind]) : shareOf(all(kind), aspects, row));
  const aligned = part('aligned'), neutral = part('neutral');
  const side = (name: Side) => (sides.includes(name) ? shareOf(aligned, sides, name) : 0);
  return { heroism: side('heroism'), villainy: side('villainy'), neutral, total: aligned + neutral };
}

/** The range for a part of the card mix: [low] or [low, high]. */
export const mixGoals = (goals: Goals, kind: keyof typeof GUIDE.mix) => GUIDE.mix[kind].map((n) => scale(goals, n));

/** A theme shrinks with a small cube, but stays the same size in a bigger one. */
export const themeGoals = (goals: Goals) => GUIDE.theme.map((n) => Math.round(n * Math.min(1, goals.main / GUIDE.size)));

/** How many cards a deck of two primary aspects and one side should be able to play. */
export function onAspectGoal(goals: Goals, aspects: MainAspect[], sides: Side[]): number {
  const perAspect = MAIN.length / aspects.length * (GUIDE.primary.neutral + GUIDE.primary.aligned / sides.length);
  return scale(goals, Math.min(2, aspects.length) * perAspect + GUIDE.none.neutral + GUIDE.none.aligned / sides.length);
}
