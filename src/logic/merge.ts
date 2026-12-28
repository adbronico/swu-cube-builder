// Checking saved cubes, and merging two copies of them. Merging is what lets Undo take back one change, and lets
// several tabs or devices edit the same cubes.
import type { Cube, CubeData, Draft, Goals, Modifications } from '../types.ts';
import { MAIN, SIDE, byId } from './cards.ts';
import { keepApart, storedPackageIds } from './packages.ts';
import { STANDARD_DRAFT, THEMES, draftBeforeChoice, goalsFor } from './targets.ts';
import { without } from './text.ts';

export const MAX_GOAL = 9999;
const MAX_NAME = 80;
const MAX_PACKS = 99;
const MAX_THEME_WORD = 40;
/** Enough for a cube that is almost all one card. */
export const MAX_COPIES = 500;
/** How many different cards can come with one leader. */
export const MAX_PACKAGED = 50;
const PRINTING_CODE = /^[A-Z\d]{2,6}_\d{3,4}$/;

/** Its fixed id lets a merge recognize the starter cube and drop it. */
export const STARTER_ID = 'default';
export const MAX_DESCRIPTION = 500;
export const MAX_NOTES = 30_000;

export const NO_MODIFICATIONS: Modifications = { packagedCards: false, packages: {} };

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const freshCube = (name: string, cards: string[] = []): Cube => ({
  id: newId(),
  name,
  description: '',
  notes: '',
  cards,
  singleton: true,
  copies: {},
  printings: {},
  goals: goalsFor(4, STANDARD_DRAFT),
  draft: STANDARD_DRAFT,
  aspects: [...MAIN],
  rareBases: false,
  uncapLeaders: false,
  modifications: NO_MODIFICATIONS,
  themes: {},
  out: {},
});
/** The empty cube a new device starts with. */
export const starterCube = (): Cube => ({ ...freshCube('My cube'), id: STARTER_ID });

// ---------- checking ----------
const text = (value: unknown, max: number) =>
  typeof value === 'string' ? value.slice(0, max) : '';
const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const booleans = (value: unknown) =>
  Object.fromEntries(
    Object.entries(isObject(value) ? value : {}).filter(
      (entry): entry is [string, boolean] => typeof entry[1] === 'boolean',
    ),
  );

/** Counts of two or more, for cards that are in the cube. */
function cleanCopies(value: unknown, cards: string[]): Record<string, number> {
  const listed = isObject(value) ? value : {};
  const copies: Record<string, number> = {};
  for (const id of cards) {
    const count = Object.hasOwn(listed, id) ? listed[id] : 1;
    if (typeof count === 'number' && Number.isInteger(count) && count > 1) {
      copies[id] = Math.min(MAX_COPIES, count);
    }
  }
  return copies;
}

/** Printing codes, for these cards. A code that is not known stays: this card list may be an old one. */
function cleanPrintings(value: unknown, cards: string[]): Record<string, string> {
  const listed = isObject(value) ? value : {};
  const printings: Record<string, string> = {};
  for (const id of cards) {
    const printing = Object.hasOwn(listed, id) ? listed[id] : undefined;
    if (typeof printing === 'string' && PRINTING_CODE.test(printing)) {
      printings[id] = printing;
    }
  }
  return printings;
}

function cleanGoals(value: unknown): Goals {
  const listed = isObject(value) ? value : {};
  const standard = goalsFor(4, STANDARD_DRAFT);
  const goal = (key: keyof Goals) => {
    const count = listed[key];
    if (typeof count !== 'number' || !Number.isFinite(count)) {
      return standard[key];
    }
    return Math.min(MAX_GOAL, Math.max(0, Math.round(count)));
  };
  return { leader: goal('leader'), main: goal('main') };
}

/** The packs, or null if there are none that make sense. */
function cleanDraft(value: unknown): Draft | null {
  const { packs, size, leadersInTotal } = isObject(value) ? value : {};
  const isCount = (count: unknown): count is number =>
    typeof count === 'number' && Number.isInteger(count) && count >= 1 && count <= MAX_PACKS;
  return isCount(packs) && isCount(size)
    ? { packs, size, leadersInTotal: leadersInTotal === true }
    : null;
}

/** The words for the themes there are. */
function cleanThemes(value: unknown): Record<string, string> {
  const listed = isObject(value) ? value : {};
  const themes: Record<string, string> = {};
  for (const theme of THEMES) {
    const word = text(listed[theme], MAX_THEME_WORD);
    if (word) {
      themes[theme] = word;
    }
  }
  return themes;
}

/** The cards that come with one leader. A leader cannot be one of them. */
function cleanPackage(value: unknown): Record<string, number> {
  const isCount = (entry: [string, unknown]): entry is [string, number] =>
    Number.isInteger(entry[1]) && Number(entry[1]) > 0;
  return Object.fromEntries(
    Object.entries(isObject(value) ? value : {})
      .filter(isCount)
      .filter(([id]) => byId.get(id)?.type !== 'leader')
      .slice(0, MAX_PACKAGED)
      .map(([id, count]) => [id, Math.min(MAX_COPIES, count)]),
  );
}

/**
 * The packaged cards, also of leaders that were taken out of the cube. A leader that is not known stays if it is in the
 * cube: this card list may be an old one.
 */
function cleanModifications(value: unknown, cards: string[]): Modifications {
  const listed = isObject(value) ? value : {};
  const packages = isObject(listed.packages) ? listed.packages : {};
  const inCube = new Set(cards);
  const isLeader = (id: string) => {
    const card = byId.get(id);
    return card ? card.type === 'leader' : inCube.has(id);
  };
  return {
    packagedCards: listed.packagedCards === true,
    packages: Object.fromEntries(
      Object.entries(packages)
        .filter(([id]) => isLeader(id))
        .map(([id, own]) => [id, cleanPackage(own)] as const)
        .filter(([, own]) => Object.keys(own).length),
    ),
  };
}

/** Makes the parts of a cube fit its cards: nothing is kept about a card that is not in it. */
function fitToCards(cube: Cube): Cube {
  const modifications = cleanModifications(cube.modifications, cube.cards);
  const fitted = keepApart({ ...cube, modifications });
  const { cards, copies, printings, out } = fitted;
  return {
    ...fitted,
    copies: cleanCopies(copies, cards),
    printings: cleanPrintings(printings, [...cards, ...storedPackageIds(fitted)]),
    out: without(out, cards),
  };
}

type Unchecked = Record<string, unknown> & { id: string; cards: unknown[] };

function cleanCube(cube: Unchecked): Cube {
  const cards = [...new Set(cube.cards.filter((id) => typeof id === 'string'))];
  const listedAspects = Array.isArray(cube.aspects) ? cube.aspects : [];
  const aspects = MAIN.filter((aspect) => listedAspects.includes(aspect));
  const goals = cleanGoals(cube.goals);
  // An unused starter cube takes the new standard, or it would look like one that someone changed.
  const isEmptyStarter = cube.id === STARTER_ID && !cards.length;
  const oldDraft = isEmptyStarter ? STANDARD_DRAFT : draftBeforeChoice(goals);
  const alignment = [...SIDE, 'both' as const].find((side) => side === cube.alignment);
  return fitToCards({
    id: cube.id,
    name: text(cube.name, MAX_NAME) || 'Cube',
    description: text(cube.description, MAX_DESCRIPTION),
    notes: text(cube.notes, MAX_NOTES),
    cards,
    singleton: cube.singleton !== false,
    copies: cleanCopies(cube.copies, cards),
    printings: cleanPrintings(
      cube.printings,
      Object.keys(isObject(cube.printings) ? cube.printings : {}),
    ),
    goals,
    draft: cleanDraft(cube.draft) ?? oldDraft,
    aspects: aspects.length ? aspects : [...MAIN],
    rareBases: cube.rareBases === true,
    uncapLeaders: cube.uncapLeaders === true,
    modifications: cleanModifications(cube.modifications, cards),
    themes: cleanThemes(cube.themes),
    out: booleans(cube.out),
    ...(alignment ? { alignment } : {}),
  });
}

/** Keeps only what is valid. Everything from storage, a file, a link or another device passes through here. */
export function clean(data: unknown): CubeData {
  const { cubes, removal } = isObject(data) ? data : {};
  const isCube = (cube: unknown): cube is Unchecked =>
    isObject(cube) && typeof cube.id === 'string' && Array.isArray(cube.cards);
  return {
    cubes: Array.isArray(cubes) ? cubes.filter(isCube).map(cleanCube) : [],
    removal: Object.fromEntries(Object.entries(booleans(removal)).filter(([id]) => byId.has(id))),
  };
}

// ---------- comparing ----------
/** Whether two values hold the same data, in whatever order their keys are. A key without a value counts as missing. */
export function same(a: unknown, b: unknown): boolean {
  if (a === b) {
    return true;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => same(item, b[index]));
  }
  if (!isObject(a) || !isObject(b)) {
    return false;
  }
  const keysOf = (object: object) =>
    Object.entries(object).flatMap(([key, value]) => (value === undefined ? [] : [key]));
  const keys = keysOf(a);
  return (
    keys.length === keysOf(b).length &&
    keys.every((key) => Object.hasOwn(b, key) && same(a[key], b[key]))
  );
}

// ---------- merging ----------
// Each merge has three versions: the base, which both sides started from, and what each side made of it. Comparing with
// the base tells who changed what, so that both sides' changes are kept.

/** Their values, except for the keys changed here since the base. */
function mergeKeys<T extends object>(base: T, mine: T, theirs: T): T {
  const merged = { ...theirs };
  for (const key of new Set([...Object.keys(base), ...Object.keys(mine)]) as Set<keyof T>) {
    if (same(base[key], mine[key])) {
      continue;
    }
    if (mine[key] === undefined) {
      delete merged[key];
    } else {
      merged[key] = mine[key];
    }
  }

  return merged;
}

function mergeModifications(
  base: Modifications,
  mine: Modifications,
  theirs: Modifications,
): Modifications {
  const leaders = [base, mine, theirs].flatMap(({ packages }) => Object.keys(packages));
  const ownOf = ({ packages }: Modifications, leader: string) =>
    Object.hasOwn(packages, leader) ? packages[leader] : {};
  return {
    ...mergeKeys(base, mine, theirs),
    packages: Object.fromEntries(
      [...new Set(leaders)].map((leader) => [
        leader,
        mergeKeys(ownOf(base, leader), ownOf(mine, leader), ownOf(theirs, leader)),
      ]),
    ),
  };
}

function mergeCube(base: Cube, mine: Cube, theirs: Cube): Cube {
  const had = new Set(base.cards);
  const have = new Set(mine.cards);
  const cards = [
    ...new Set([
      ...theirs.cards.filter((id) => have.has(id) || !had.has(id)), // not the ones removed here
      ...mine.cards.filter((id) => !had.has(id)), // added here
    ]),
  ];
  return fitToCards({
    ...mergeKeys(base, mine, theirs),
    cards,
    copies: mergeKeys(base.copies, mine.copies, theirs.copies),
    printings: mergeKeys(base.printings, mine.printings, theirs.printings),
    modifications: mergeModifications(base.modifications, mine.modifications, theirs.modifications),
    goals: mergeKeys(base.goals, mine.goals, theirs.goals),
    themes: mergeKeys(base.themes, mine.themes, theirs.themes),
    out: mergeKeys(base.out, mine.out, theirs.out),
  });
}

/** Whether a cube is still the empty one that a new device starts with. */
export const isUntouchedStarter = (cube: Cube) =>
  cube.id === STARTER_ID && same(cube, starterCube());

/**
 * Without a base, nobody can tell which of two versions of a cube is newer, so both are kept. This happens when someone
 * keeps their cubes without an account, changes them, and signs in again.
 */
function asOwnCube(cube: Cube): Cube {
  const suffix = ' (this browser)';
  return { ...cube, id: newId(), name: cube.name.slice(0, MAX_NAME - suffix.length) + suffix };
}

/** Combines the changes made here (base to mine) with those made elsewhere (base to theirs). */
export function merge(base: CubeData, mine: CubeData, theirs: CubeData): CubeData {
  const index = (data: CubeData) => new Map(data.cubes.map((cube) => [cube.id, cube]));
  const inBase = index(base);
  const inMine = index(mine);
  const inTheirs = index(theirs);
  const unchanged = (cube: Cube) => inBase.has(cube.id) && same(inBase.get(cube.id), cube);

  // A cube that is gone from one copy was deleted there. It stays deleted, unless the other copy changed it since.
  const fromTheirs = theirs.cubes
    .filter((cube) => inMine.has(cube.id) || !unchanged(cube))
    .flatMap((cube) => {
      const own = inMine.get(cube.id);
      if (!own || same(own, cube)) {
        return [cube];
      }
      const old = inBase.get(cube.id);
      return old ? [mergeCube(old, own, cube)] : [cube, asOwnCube(own)];
    });
  const isReplaced = (cube: Cube) => isUntouchedStarter(cube) && theirs.cubes.length > 0;
  const onlyMine = mine.cubes.filter(
    (cube) => !inTheirs.has(cube.id) && !unchanged(cube) && !isReplaced(cube),
  );

  const cubes = [...fromTheirs, ...onlyMine];
  return {
    cubes: cubes.length ? cubes : [freshCube('My cube')],
    removal: mergeKeys(base.removal, mine.removal, theirs.removal),
  };
}
