// Saving cubes to the person's account, and taking what their other devices saved. Saving only happens when they ask for
// it, because saves are what the free plan runs out of first.
import { changesTo, receive, saved, type CloudChange, type CloudDoc, type CloudPoint } from '../logic/cloud.ts';
import { clean, merge, same } from '../logic/merge.ts';
import type { Cube } from '../types.ts';
import { createStore } from './create-store.ts';
import { saveStatus } from './save-status.ts';
import { adopt, catchUp, claimStarter, editCube, onEdit, openedCube, sharedData } from './store.ts';

const MAX_ATTEMPTS = 5;
export const POINT_KEY = 'swu-cube-builder-account';

/** The person's documents. */
export interface CloudDrive {
  /** The settings, and the cubes saved since then. */
  read: (since: number) => Promise<CloudDoc[]>;
  /** Saves all of it or nothing. Gives false if another device saved one of these in between. */
  write: (changes: CloudChange[]) => Promise<boolean>;
}

// ---------- where this browser and the account last agreed ----------
// All tabs share it, so it is read from storage each time.
export function getPoint(): CloudPoint | null {
  try {
    const point: CloudPoint | null = JSON.parse(localStorage.getItem(POINT_KEY) ?? 'null');
    return point && { ...point, base: clean(point.base) }; // it may be from before a setting existed
  } catch { return null; }
}
export const setPoint = (point: CloudPoint) => localStorage.setItem(POINT_KEY, JSON.stringify(point));
export const forgetPoint = () => localStorage.removeItem(POINT_KEY);

// ---------- syncing ----------
let drive: CloudDrive | null = null;

/** Takes what is new in the account and, if asked, saves what is new here. Gives up quietly if the person signs out meanwhile. */
async function exchange(from: CloudDrive, save: boolean): Promise<void> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const docs = await from.read(getPoint()?.since ?? 0);
    const last = getPoint();
    if (drive !== from || !last) return;
    catchUp();
    claimStarter();
    const point = receive(last, docs), merged = merge(last.base, sharedData(), point.base);
    if (!same(merged, sharedData())) adopt(merged);
    setPoint(point); // after the cubes: another tab may read both in between

    const changes = changesTo(point, merged);
    if (!save || !changes.length) return;
    const done = await from.write(changes);
    if (drive !== from || !getPoint()) return;
    if (done) { setPoint(saved(point, changes, merged)); return; }
  }
  throw new Error('Other devices kept saving first');
}

/** None if nobody is signed in. */
export type CloudState = 'none' | 'saved' | 'unsaved' | 'saving';
export const cloudStore = createStore<CloudState>('none');

/** The open cube as the account last had it, if it has changed since. A cube that was never saved has no such copy. */
export function savedCopy(): Cube | null {
  const open = openedCube(), copy = drive && getPoint()?.base.cubes.find((q) => q.id === open.id);
  return copy && !same(copy, open) ? copy : null;
}
/** Puts the open cube back to that copy. */
export function resetCube(): void {
  const copy = savedCopy();
  if (copy) editCube(copy, 'Unsaved changes reset');
}

/** Works out whether the account has everything. Undoing a change can make that true again. */
function compare(): CloudState {
  const point = getPoint();
  const state = !drive || !point ? 'none' : changesTo(point, sharedData()).length ? 'unsaved' : 'saved';
  cloudStore.set(state);
  return state;
}
function show(): void {
  const state = compare();
  if (state !== 'none') saveStatus.set(state === 'saved' ? 'Saved to your account.' : 'You have changes that are not saved to your account yet.');
}

const showIfIdle = () => { if (cloudStore.get() !== 'saving') show(); };

function explain(error: unknown): string {
  const code = String((error as { code?: unknown } | null)?.code);
  if (code.includes('resource-exhausted')) return 'The free daily limit for accounts is used up. Your changes are kept in this browser. Save them tomorrow.';
  return 'Could not reach your account. Your changes are kept in this browser. Try saving again later.';
}

let running: Promise<boolean> | null = null, again = false, saveWanted = false;
async function run(): Promise<boolean> {
  const from = drive;
  if (!from) return false;
  try {
    do {
      const save = saveWanted;
      again = saveWanted = false;
      if (save) { cloudStore.set('saving'); saveStatus.set('Saving to your account…'); }
      await exchange(from, save);
    } while (again && drive === from);
    if (drive !== from) return false;
    show();
    return cloudStore.get() === 'saved';
  } catch (error) {
    if (drive !== from) return false;
    console.warn('Syncing failed:', error);
    compare();
    saveStatus.set(explain(error));
    return false;
  } finally {
    saveWanted = false;
  }
}
function sync(save: boolean): Promise<boolean> {
  saveWanted ||= save;
  if (running) again = true;
  else running = run().finally(() => { running = null; });
  return running;
}

/** Saves to the account. Tells whether the account now has everything. */
export const saveToCloud = () => sync(true);
/** Takes what other devices saved, without saving anything. */
export const checkCloud = () => sync(false);

export function startCloud(from: CloudDrive, save: boolean): Promise<boolean> {
  drive = from;
  return sync(save);
}
export function stopCloud(): void {
  drive = null;
  cloudStore.set('none');
}

/** Notices what is not saved yet. */
export const watchForEdits = () => onEdit(showIfIdle);
/** The same, and looks for changes from other devices when the person returns to the page. */
export function watchForChanges(): void {
  watchForEdits();
  window.addEventListener('storage', showIfIdle); // another tab changed or saved something
  document.addEventListener('visibilitychange', () => { if (drive && !document.hidden) checkCloud(); });
  window.addEventListener('online', () => { if (drive) checkCloud(); });
}
