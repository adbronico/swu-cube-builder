// Checking saved cubes, and merging two copies of them. Merging is what lets Undo take back one change, and lets
// several tabs or devices edit the same cubes.
import { MAIN, SIDE, byId } from './cards.js';
import { goalsFor, THEMES } from './targets.js';
import { without } from './util.js';

const MAX_GOAL = 9999;

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const freshCube = (name, cards = []) => ({ id: newId(), name, cards, goals: goalsFor(4), aspects: [...MAIN], rareBases: false, uncapLeaders: false, themes: {}, out: {} });
/** The empty cube a new device starts with. Its fixed id lets a merge recognize and drop it. */
export const starterCube = () => ({ ...freshCube('My cube'), id: 'default' });

const text = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const booleans = (value) => Object.fromEntries(Object.entries(isObject(value) ? value : {}).filter(([, v]) => typeof v === 'boolean'));

function cleanCube(q) {
  const cards = [...new Set(q.cards.filter((id) => typeof id === 'string'))];
  const aspects = MAIN.filter((a) => Array.isArray(q.aspects) && q.aspects.includes(a));
  const goal = ([key, standard]) => [key, Number.isFinite(q.goals?.[key]) ? Math.min(MAX_GOAL, Math.max(0, Math.round(q.goals[key]))) : standard];
  return {
    id: q.id,
    name: text(q.name, 80) || 'Cube',
    cards,
    goals: Object.fromEntries(Object.entries(goalsFor(4)).map(goal)),
    aspects: aspects.length ? aspects : [...MAIN],
    rareBases: q.rareBases === true,
    uncapLeaders: q.uncapLeaders === true,
    themes: Object.fromEntries(THEMES.map((t) => [t, text(q.themes?.[t], 40)]).filter(([, word]) => word)),
    out: without(booleans(q.out), cards),
    ...([...SIDE, 'both'].includes(q.alignment) ? { alignment: q.alignment } : {}), // left out until one is picked
  };
}

/** Keeps only what is valid. Everything from storage, a file, a link or another device passes through here. */
export function clean(data) {
  const cubes = Array.isArray(data?.cubes) ? data.cubes : [];
  return {
    cubes: cubes.filter((q) => typeof q?.id === 'string' && Array.isArray(q.cards)).map(cleanCube),
    removal: Object.fromEntries(Object.entries(booleans(data?.removal)).filter(([id]) => byId.has(id))),
  };
}

const sortKeys = (_, value) => (isObject(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value);
/** Whether two values hold the same data, in whatever order their keys are. */
export const same = (a, b) => JSON.stringify(a, sortKeys) === JSON.stringify(b, sortKeys);

/** Their values, except for the keys changed here since the base. */
function mergeKeys(base, mine, theirs) {
  const merged = { ...theirs };
  for (const key of new Set([...Object.keys(base), ...Object.keys(mine)])) {
    if (same(base[key], mine[key])) continue;
    if (mine[key] === undefined) delete merged[key]; else merged[key] = mine[key];
  }
  return merged;
}

function mergeCube(base, mine, theirs) {
  if (!base) {
    const cards = [...new Set([...theirs.cards, ...mine.cards])];
    return { ...theirs, cards, out: without({ ...theirs.out, ...mine.out }, cards) };
  }
  const had = new Set(base.cards), have = new Set(mine.cards);
  const cards = [...new Set([
    ...theirs.cards.filter((id) => have.has(id) || !had.has(id)), // not the ones removed here
    ...mine.cards.filter((id) => !had.has(id)), // added here
  ])];
  return {
    ...mergeKeys(base, mine, theirs),
    cards,
    goals: mergeKeys(base.goals, mine.goals, theirs.goals),
    themes: mergeKeys(base.themes, mine.themes, theirs.themes),
    out: without(mergeKeys(base.out, mine.out, theirs.out), cards),
  };
}

const isUntouchedStarter = (q) => q.id === 'default' && !q.cards.length && !Object.keys(q.out).length;

/** Combines the changes made here (base to mine) with those made elsewhere (base to theirs). */
export function merge(base, mine, theirs) {
  const index = (data) => new Map(data.cubes.map((q) => [q.id, q]));
  const inBase = index(base), inMine = index(mine), inTheirs = index(theirs);
  const unchanged = (q) => inBase.has(q.id) && same(inBase.get(q.id), q);
  const cubes = [
    // A cube that is gone from one copy was deleted there, unless the other copy changed it since.
    ...theirs.cubes.filter((q) => inMine.has(q.id) || !unchanged(q))
      .map((q) => (inMine.has(q.id) ? mergeCube(inBase.get(q.id), inMine.get(q.id), q) : q)),
    ...mine.cubes.filter((q) => !inTheirs.has(q.id) && !unchanged(q) && !(isUntouchedStarter(q) && theirs.cubes.length)),
  ];
  return { cubes: cubes.length ? cubes : [freshCube('My cube')], removal: mergeKeys(base.removal, mine.removal, theirs.removal) };
}
