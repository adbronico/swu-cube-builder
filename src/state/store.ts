// The saved cubes, and every way to change them.
import * as edits from '../logic/cube.ts';
import { STARTER_ID, clean, freshCube, isUntouchedStarter, merge, newId, same, starterCube } from '../logic/merge.ts';
import type { Cube, CubeData } from '../types.ts';
import { createStore, useStore } from './create-store.ts';
import { toast } from './toast.ts';

const KEY = 'swu-cube-builder';
const MAX_UNDO = 100;

/** Which cube is open, the panel's layout and the sync position stay with this browser. The rest can be shared. */
interface State extends CubeData {
  current: number;
  showThemes: boolean;
  /** The copy that this browser and the server last agreed on. */
  sync: { rev: string; base: CubeData };
  canUndo: boolean;
}

function load(): State {
  let saved: Partial<State> | null = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { /* nothing usable is saved: start fresh */ }
  const { cubes, removal } = clean(saved), { current, sync } = saved ?? {};
  if (!cubes.length) cubes.push(starterCube());
  return {
    cubes, removal,
    current: typeof current === 'number' && cubes[current] ? current : 0,
    showThemes: saved?.showThemes === true,
    sync: { rev: typeof sync?.rev === 'string' ? sync.rev : '', base: clean(sync?.base) },
    canUndo: false,
  };
}

const store = createStore(load());
const { get } = store;

function set(change: Partial<State>): void {
  const { canUndo, ...saved } = { ...get(), ...change };
  store.set({ ...saved, canUndo });
  try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { toast('Could not save in this browser. Export your cube to keep it.'); }
}

// ---------- reading ----------
export const useCubes = () => useStore(store);
export const cubeOf = (state: State): Cube => state.cubes[state.current];
export const openedCube = (): Cube => cubeOf(get());
export const sharedData = (): CubeData => ({ cubes: get().cubes, removal: get().removal });

const editListeners = new Set<() => void>();
/** Calls the listener after each change made by a person here, but not after one that came from elsewhere. */
export const onEdit = (listener: () => void) => { editListeners.add(listener); };

// ---------- changing ----------
let undoable: { before: CubeData; after: CubeData; open: string }[] = [];

/** Makes a change that can be undone. */
function change(next: Partial<CubeData & Pick<State, 'current'>>, message?: string): void {
  const before = sharedData(), open = openedCube().id;
  set(next);
  undoable = [...undoable, { before, open, after: sharedData() }].slice(-MAX_UNDO);
  set({ canUndo: true });
  for (const listener of editListeners) listener();
  if (message) toast(message, undo);
}

/** Takes back only what the last change did, so that later changes from another tab or device stay. */
export function undo(): void {
  const last = undoable.pop();
  if (!last) return;
  adopt(merge(last.after, last.before, sharedData()), last.open);
  set({ canUndo: undoable.length > 0 });
  for (const listener of editListeners) listener();
  toast('Undone');
}

/** Replaces the cubes with another copy of them, keeping a cube open if it is still there. */
export function adopt({ cubes, removal }: CubeData, openId = openedCube().id): void {
  const i = cubes.findIndex((q) => q.id === openId);
  set({ cubes, removal, current: i >= 0 ? i : Math.min(get().current, cubes.length - 1) });
}

export const openCube = (index: number) => set({ current: index });
export const addCube = (cube: Cube, message?: string) => change({ cubes: [...get().cubes, cube], current: get().cubes.length }, message);
export const newCube = (name: string) => addCube(freshCube(name));
export const copyCube = () => addCube({ ...openedCube(), id: newId(), name: `${openedCube().name} copy` }, 'Cube copied');
export function deleteCube(): void {
  const { id, name } = openedCube(), left = get().cubes.filter((q) => q.id !== id);
  const cubes = left.length ? left : [freshCube('My cube')];
  change({ cubes, current: Math.min(get().current, cubes.length - 1) }, `Deleted ${name}`);
}

/** Changes the open cube. */
export function editCube(edit: Partial<Cube> | ((cube: Cube) => Cube), message?: string): void {
  const old = openedCube(), next = typeof edit === 'function' ? edit(old) : { ...old, ...edit };
  change({ cubes: get().cubes.map((q) => (q === old ? next : q)) }, message);
}
export function toggleSide(side: Parameters<typeof edits.toggleSide>[1]): void {
  const next = edits.toggleSide(openedCube(), side);
  if (next) editCube(next); else toast('Keep at least one alignment on. Turn the other one on first.');
}
export function toggleAspect(aspect: Parameters<typeof edits.toggleAspect>[1]): void {
  const next = edits.toggleAspect(openedCube(), aspect);
  if (next) editCube(next); else toast('Keep at least one aspect on. Turn another one on first.');
}
export const setRemoval = (id: string, value: boolean) => change({ removal: { ...get().removal, [id]: value } });

// ---------- this browser only ----------
export const setShowThemes = (showThemes: boolean) => set({ showThemes });
export const syncPoint = () => get().sync;
export const setSyncPoint = (rev: string, base: CubeData) => set({ sync: { rev, base } });

/** Takes the cubes that another tab saved, so that this tab does not later overwrite them with old ones. */
export function catchUp(): void {
  let theirs: CubeData;
  try { theirs = clean(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return; } // damaged: keep what this tab has
  if (theirs.cubes.length && !same(theirs, sharedData())) adopt(theirs);
}
export const followOtherTabs = () => window.addEventListener('storage', (e) => { if (e.key === KEY) catchUp(); });

// ---------- accounts ----------
/** Gives the starter cube an id of its own once it is in use, so that it never merges with one from another device. */
export function claimStarter(): void {
  const starter = get().cubes.find((q) => q.id === STARTER_ID);
  if (!starter || isUntouchedStarter(starter)) return;
  const id = newId(), rename = <T extends CubeData>(data: T): T => ({ ...data, cubes: data.cubes.map((q) => (q.id === STARTER_ID ? { ...q, id } : q)) });
  undoable = undoable.map(({ before, after, open }) => ({ before: rename(before), after: rename(after), open: open === STARTER_ID ? id : open }));
  set(rename(sharedData()));
}
export function forgetUndo(): void {
  undoable = [];
  set({ canUndo: false });
}
/** Takes all cubes out of this browser. */
export function resetCubes(): void {
  set({ cubes: [starterCube()], removal: {}, current: 0 });
  forgetUndo();
}
