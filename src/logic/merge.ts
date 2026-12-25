// Checking saved cubes, and merging two copies of them. Merging is what lets Undo take back one change, and lets
// several tabs or devices edit the same cubes.
import type { Cube, CubeData } from '../types.ts';
import { MAIN, SIDE, byId } from './cards.ts';
import { goalsFor, THEMES } from './targets.ts';
import { without } from './text.ts';

const MAX_GOAL = 9999;
export const MAX_COPIES = 99;

/** Its fixed id lets a merge recognize the starter cube and drop it. */
export const STARTER_ID = 'default';
export const MAX_DESCRIPTION = 500, MAX_NOTES = 30_000;

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const freshCube = (name: string, cards: string[] = []): Cube => ({ id: newId(), name, description: '', notes: '', cards, singleton: true, copies: {}, goals: goalsFor(4), aspects: [...MAIN], rareBases: false, uncapLeaders: false, themes: {}, out: {} });
/** The empty cube a new device starts with. */
export const starterCube = (): Cube => ({ ...freshCube('My cube'), id: STARTER_ID });

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.slice(0, max) : '');
const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const booleans = (value: unknown) => Object.fromEntries(Object.entries(isObject(value) ? value : {}).filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean'));

/** Counts of two or more, for cards that are in the cube. */
function cleanCopies(value: unknown, cards: string[]): Record<string, number> {
  const inCube = new Set(cards);
  return Object.fromEntries(Object.entries(isObject(value) ? value : {})
    .filter((entry): entry is [string, number] => inCube.has(entry[0]) && Number.isInteger(entry[1]) && Number(entry[1]) > 1)
    .map(([id, n]) => [id, Math.min(MAX_COPIES, n)]));
}

type Unchecked = Record<string, unknown>;

function cleanCube(q: Unchecked & { id: string; cards: unknown[] }): Cube {
  const cards = [...new Set(q.cards.filter((id) => typeof id === 'string'))];
  const { aspects: listed, goals, themes } = q;
  const aspects = MAIN.filter((a) => Array.isArray(listed) && listed.includes(a));
  const standard = goalsFor(4);
  const goal = (key: keyof typeof standard) => {
    const n = isObject(goals) ? goals[key] : undefined;
    return typeof n === 'number' && Number.isFinite(n) ? Math.min(MAX_GOAL, Math.max(0, Math.round(n))) : standard[key];
  };
  const alignment = [...SIDE, 'both' as const].find((side) => side === q.alignment);
  return {
    id: q.id,
    name: text(q.name, 80) || 'Cube',
    description: text(q.description, MAX_DESCRIPTION),
    notes: text(q.notes, MAX_NOTES),
    cards,
    singleton: q.singleton !== false,
    copies: cleanCopies(q.copies, cards),
    goals: { leader: goal('leader'), main: goal('main') },
    aspects: aspects.length ? aspects : [...MAIN],
    rareBases: q.rareBases === true,
    uncapLeaders: q.uncapLeaders === true,
    themes: Object.fromEntries(THEMES.map((t) => [t, text(isObject(themes) ? themes[t] : '', 40)]).filter(([, word]) => word)),
    out: without(booleans(q.out), cards),
    ...(alignment ? { alignment } : {}),
  };
}

/** Keeps only what is valid. Everything from storage, a file, a link or another device passes through here. */
export function clean(data: unknown): CubeData {
  const { cubes, removal } = isObject(data) ? data : {};
  const isCube = (q: unknown): q is Unchecked & { id: string; cards: unknown[] } => isObject(q) && typeof q.id === 'string' && Array.isArray(q.cards);
  return {
    cubes: Array.isArray(cubes) ? cubes.filter(isCube).map(cleanCube) : [],
    removal: Object.fromEntries(Object.entries(booleans(removal)).filter(([id]) => byId.has(id))),
  };
}

const sortKeys = (_: string, value: unknown) => (isObject(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value);
/** Whether two values hold the same data, in whatever order their keys are. */
export const same = (a: unknown, b: unknown): boolean => JSON.stringify(a, sortKeys) === JSON.stringify(b, sortKeys);

/** Their values, except for the keys changed here since the base. */
function mergeKeys<T extends object>(base: T, mine: T, theirs: T): T {
  const merged = { ...theirs };
  for (const key of new Set([...Object.keys(base), ...Object.keys(mine)]) as Set<keyof T>) {
    if (same(base[key], mine[key])) continue;
    if (mine[key] === undefined) delete merged[key]; else merged[key] = mine[key];
  }
  return merged;
}

function mergeCube(base: Cube | undefined, mine: Cube, theirs: Cube): Cube {
  if (!base) {
    const cards = [...new Set([...theirs.cards, ...mine.cards])];
    return { ...theirs, cards, copies: cleanCopies({ ...theirs.copies, ...mine.copies }, cards), out: without({ ...theirs.out, ...mine.out }, cards) };
  }
  const had = new Set(base.cards), have = new Set(mine.cards);
  const cards = [...new Set([
    ...theirs.cards.filter((id) => have.has(id) || !had.has(id)), // not the ones removed here
    ...mine.cards.filter((id) => !had.has(id)), // added here
  ])];
  return {
    ...mergeKeys(base, mine, theirs),
    cards,
    copies: cleanCopies(mergeKeys(base.copies, mine.copies, theirs.copies), cards),
    goals: mergeKeys(base.goals, mine.goals, theirs.goals),
    themes: mergeKeys(base.themes, mine.themes, theirs.themes),
    out: without(mergeKeys(base.out, mine.out, theirs.out), cards),
  };
}

export const isUntouchedStarter = (q: Cube) => q.id === STARTER_ID && same(q, starterCube());

/** Combines the changes made here (base to mine) with those made elsewhere (base to theirs). */
export function merge(base: CubeData, mine: CubeData, theirs: CubeData): CubeData {
  const index = (data: CubeData) => new Map(data.cubes.map((q) => [q.id, q]));
  const inBase = index(base), inMine = index(mine), inTheirs = index(theirs);
  const unchanged = (q: Cube) => inBase.has(q.id) && same(inBase.get(q.id), q);
  const cubes = [
    // A cube that is gone from one copy was deleted there, unless the other copy changed it since.
    ...theirs.cubes.filter((q) => inMine.has(q.id) || !unchanged(q)).map((q) => {
      const own = inMine.get(q.id);
      return own ? mergeCube(inBase.get(q.id), own, q) : q;
    }),
    ...mine.cubes.filter((q) => !inTheirs.has(q.id) && !unchanged(q) && !(isUntouchedStarter(q) && theirs.cubes.length)),
  ];
  return { cubes: cubes.length ? cubes : [freshCube('My cube')], removal: mergeKeys(base.removal, mine.removal, theirs.removal) };
}
