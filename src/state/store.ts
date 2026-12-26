// The saved cubes, and every way to change them.
import { toggleAspect as withAspectToggled, toggleSide as withSideToggled } from '../logic/cube.ts';
import {
  STARTER_ID,
  clean,
  freshCube,
  isUntouchedStarter,
  merge,
  newId,
  same,
  starterCube,
} from '../logic/merge.ts';
import type { Cube, CubeData, MainAspect, Side } from '../types.ts';
import { createStore, useStore } from './create-store.ts';
import { clearUndoToast, toast } from './toast.ts';

const KEY = 'swu-cube-builder';
const MAX_UNDO = 100;

/** Which cube is open, the panel's layout and the sync position stay with this browser. The rest can be shared. */
interface State extends CubeData {
  /** The position of the open cube. */
  current: number;
  showThemes: boolean;
  /**
   * Each cube as it was when "Save choices" was last pressed, or when it came into this browser. Every change is kept in
   * the browser at once, so this is only what a reset goes back to. An account has copies of its own: see cloud.ts.
   */
  savedCubes: Cube[];
  sync: SyncPoint;
  canUndo: boolean;
}

/** The copy that this browser and the home server last agreed on. */
interface SyncPoint {
  rev: string;
  base: CubeData;
}
const cleanSync = (sync: Partial<SyncPoint> | undefined): SyncPoint => ({
  rev: typeof sync?.rev === 'string' ? sync.rev : '',
  base: clean(sync?.base),
});

/** Adds a copy of each cube that has none yet. */
function withCopies(savedCubes: Cube[], cubes: Cube[]): Cube[] {
  const known = new Set(savedCubes.map((cube) => cube.id));
  return [...savedCubes, ...cubes.filter((cube) => !known.has(cube.id))];
}

/** What this tab last read from storage or wrote to it. Any other text there comes from another tab. */
let lastStored: string | null = null;

function load(): State {
  let saved: Partial<State> | null = null;
  try {
    lastStored = localStorage.getItem(KEY);
    saved = JSON.parse(lastStored ?? 'null');
  } catch {
    // Nothing usable is saved, so start fresh.
  }
  const { cubes, removal } = clean(saved);
  const { current, sync } = saved ?? {};
  if (!cubes.length) {
    cubes.push(starterCube());
  }
  const ids = new Set(cubes.map((cube) => cube.id));
  const copies = clean({ cubes: saved?.savedCubes }).cubes.filter((cube) => ids.has(cube.id));
  return {
    cubes,
    removal,
    savedCubes: withCopies(copies, cubes),
    current: typeof current === 'number' && cubes[current] ? current : 0,
    showThemes: saved?.showThemes === true,
    sync: cleanSync(sync),
    canUndo: false,
  };
}

const store = createStore(load());
const { get } = store;

/** False while the browser refuses to store the cubes, as when its storage is full. */
let isStored = true;

/** Changes the state and keeps it in this browser. */
function set(changes: Partial<State>): void {
  const { canUndo, ...saved } = { ...get(), ...changes };
  saved.savedCubes = withCopies(saved.savedCubes, saved.cubes);
  store.set({ ...saved, canUndo });

  // A copy that is no different from its cube is left out, to save space. Loading puts it back.
  const isChanged = (copy: Cube) =>
    saved.cubes.some((cube) => cube.id === copy.id && cube !== copy);
  const stored = { ...saved, savedCubes: saved.savedCubes.filter(isChanged) };
  try {
    const text = JSON.stringify(stored);
    localStorage.setItem(KEY, text);
    lastStored = text;
    isStored = true;
  } catch {
    isStored = false;
    toast('Could not save in this browser. Export your cube to keep it.');
  }
}

// ---------- reading ----------
/** The state, for components: they are drawn again when it changes. */
export const useCubes = () => useStore(store);
export const cubeOf = (state: State): Cube => state.cubes[state.current];
/** The open cube right now, for code outside of components. */
export const openedCube = (): Cube => cubeOf(get());
/** What is synced with other devices. */
export const sharedData = (): CubeData => ({ cubes: get().cubes, removal: get().removal });

const editListeners = new Set<() => void>();
/** Calls the listener after each change made by a person here, but not after one that came from elsewhere. */
export const onEdit = (listener: () => void) => {
  editListeners.add(listener);
};

function reportEdit(): void {
  for (const listener of editListeners) {
    listener();
  }
}

// ---------- changing ----------
interface Edit {
  before: CubeData;
  after: CubeData;
  /** The id of the cube that was open. */
  open: string;
}
/** The changes that can be undone, oldest first. */
let undoable: Edit[] = [];
/** Whether there is something to undo is not stored: a new visit starts without. */
const updateCanUndo = () => store.set({ ...get(), canUndo: undoable.length > 0 });

/** Makes a change that can be undone. */
function change(next: Partial<CubeData & Pick<State, 'current'>>, message?: string): void {
  const before = sharedData();
  const open = openedCube().id;
  set({ ...next, canUndo: true });
  undoable = [...undoable, { before, open, after: sharedData() }].slice(-MAX_UNDO);
  reportEdit();
  if (!isStored) {
    return; // the message about that must stay
  }
  if (message) {
    toast(message, undo);
  } else {
    clearUndoToast(); // its button would take back this change instead of the one it names
  }
}

/** Takes back only what the last change did, so that later changes from another tab or device stay. */
export function undo(): void {
  catchUp();
  const last = undoable.pop();
  if (!last) {
    return;
  }
  // A merge in reverse: starting from how things were after the change, going back to before is "our" change.
  showCubes(merge(last.after, last.before, sharedData()), last.open);
  updateCanUndo();
  reportEdit();
  toast('Undone');
}

/** Replaces the cubes with another copy of them, keeping a cube open if it is still there. */
function showCubes(
  { cubes, removal }: CubeData,
  openId = openedCube().id,
  changes: Partial<State> = {},
): void {
  const index = cubes.findIndex((cube) => cube.id === openId);
  const nearest = Math.min(get().current, cubes.length - 1);
  set({ ...changes, cubes, removal, current: index >= 0 ? index : nearest });
}

/** Takes the cubes from another device. What changed there is not an unsaved change here, so a reset keeps it. */
export function adopt(data: CubeData): void {
  const before = sharedData();
  const { cubes } = merge(before, { ...before, cubes: get().savedCubes }, data);
  showCubes(data, openedCube().id, { savedCubes: cubes });
}

export function openCube(index: number): void {
  const id = get().cubes[index]?.id;
  catchUp(); // which may move the cubes
  const current = get().cubes.findIndex((cube) => cube.id === id);
  if (current >= 0) {
    set({ current });
  }
}
/** Adds a cube and opens it. */
export function addCube(cube: Cube, message?: string): void {
  catchUp();
  change({ cubes: [...get().cubes, cube], current: get().cubes.length }, message);
}
export const newCube = (name: string, settings: Partial<Cube> = {}) =>
  addCube({ ...freshCube(name), ...settings });
export function copyCube(): void {
  catchUp();
  const cube = openedCube();
  addCube({ ...cube, id: newId(), name: `${cube.name} copy` }, 'Cube copied');
}

/** Deletes the open cube. There is always a cube, so the last one makes place for an empty one. */
export function deleteCube(): void {
  const { id, name } = openedCube();
  catchUp();
  const left = get().cubes.filter((cube) => cube.id !== id);
  const cubes = left.length ? left : [freshCube('My cube')];
  change({ cubes, current: Math.min(get().current, cubes.length - 1) }, `Deleted ${name}`);
}

/** Some new values for a cube, or one of the changes in logic/cube.ts. */
type CubeEdit = Partial<Cube> | ((cube: Cube) => Cube);

/** Changes the open cube. */
export function editCube(edit: CubeEdit, message?: string): void {
  editCubeById(openedCube().id, edit, message);
}

/**
 * Changes a cube that may not be the open one anymore. While a dialog is open, another device can delete its cube, and
 * then another one opens. Gives false if the cube is gone.
 */
export function editCubeById(id: string, edit: CubeEdit, message?: string): boolean {
  catchUp();
  const old = get().cubes.find((cube) => cube.id === id);
  if (!old) {
    return false;
  }
  const next = typeof edit === 'function' ? edit(old) : { ...old, ...edit };
  change({ cubes: get().cubes.map((cube) => (cube === old ? next : cube)) }, message);
  return true;
}

export function toggleSide(side: Side): void {
  catchUp();
  const next = withSideToggled(openedCube(), side);
  if (next) {
    editCube(next);
  } else {
    toast('Keep at least one alignment on. Turn the other one on first.');
  }
}

export function toggleAspect(aspect: MainAspect): void {
  catchUp();
  const next = withAspectToggled(openedCube(), aspect);
  if (next) {
    editCube(next);
  } else {
    toast('Keep at least one aspect on. Turn another one on first.');
  }
}

/** Corrects whether a card counts as removal, in all of the person's cubes. */
export function setRemoval(id: string, value: boolean): void {
  catchUp();
  change({ removal: { ...get().removal, [id]: value } });
}

// ---------- this browser only ----------
/** The open cube as it was last saved here. */
export const locallySaved = () => get().savedCubes.find((cube) => cube.id === openedCube().id);
/** Makes the open cube, as it is now, what a reset goes back to. */
export function saveLocally(): void {
  catchUp();
  const open = openedCube();
  set({ savedCubes: get().savedCubes.map((cube) => (cube.id === open.id ? open : cube)) });
}

export function setShowThemes(showThemes: boolean): void {
  catchUp();
  set({ showThemes });
}
/** Where this browser and the home server last agreed. */
export const syncPoint = () => get().sync;
export function setSyncPoint(rev: string, base: CubeData): void {
  catchUp();
  set({ sync: { rev, base } });
}

/**
 * Takes the cubes that another tab saved, so that this tab does not overwrite them with old ones. It comes before every
 * change, because a tab that was asleep may not have heard from the others. What goes with the cubes comes along: with an
 * old sync point, a card that another device removed would look newly added here.
 */
export function catchUp(): void {
  if (!isStored) {
    return; // what is stored is older than what this tab has
  }
  let theirs: CubeData;
  let savedCubes: Cube[];
  let sync: SyncPoint;
  try {
    const text = localStorage.getItem(KEY);
    if (text === lastStored) {
      return;
    }
    lastStored = text;
    const saved = JSON.parse(text ?? 'null');
    theirs = clean(saved);
    savedCubes = withCopies(clean({ cubes: saved?.savedCubes }).cubes, theirs.cubes);
    sync = cleanSync(saved?.sync);
  } catch {
    return; // it is damaged, so keep what this tab has
  }
  const isNew =
    !same(theirs, sharedData()) ||
    !same(savedCubes, get().savedCubes) ||
    sync.rev !== get().sync.rev;
  if (theirs.cubes.length && isNew) {
    showCubes(theirs, openedCube().id, { savedCubes, sync });
  }
}
export function followOtherTabs(): void {
  window.addEventListener('storage', (event) => {
    if (event.key === KEY) {
      catchUp();
    }
  });
  // A page that the Back button brings back has missed those events, and so may a tab that a phone put to sleep.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      catchUp();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      catchUp();
    }
  });
}

// ---------- accounts ----------
/** Gives the starter cube an id of its own once it is in use, so that it never merges with one from another device. */
export function claimStarter(): void {
  const starter = get().cubes.find((cube) => cube.id === STARTER_ID);
  if (!starter || isUntouchedStarter(starter)) {
    return;
  }
  const id = newId();
  const renameIn = (cubes: Cube[]) =>
    cubes.map((cube) => (cube.id === STARTER_ID ? { ...cube, id } : cube));
  const rename = (data: CubeData): CubeData => ({ ...data, cubes: renameIn(data.cubes) });
  undoable = undoable.map(({ before, after, open }) => ({
    before: rename(before),
    after: rename(after),
    open: open === STARTER_ID ? id : open,
  }));
  set({ ...rename(sharedData()), savedCubes: renameIn(get().savedCubes) });
}

/** Stores nothing: another tab may just have signed out, and storing this tab's cubes would bring them back. */
export function forgetUndo(): void {
  undoable = [];
  updateCanUndo();
}

/** Takes all cubes out of this browser. */
export function resetCubes(): void {
  set({ cubes: [starterCube()], removal: {}, current: 0, savedCubes: [] });
  forgetUndo();
}
