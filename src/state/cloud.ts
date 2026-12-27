// Saving cubes to the person's account, and taking what their other devices saved. Saving only happens when they ask for
// it, because saves are what the free plan runs out of first.
import {
  changesTo,
  ownBase,
  receive,
  saved,
  withSending,
  type CloudChange,
  type CloudDoc,
  type CloudPoint,
} from '../logic/cloud.ts';
import { sharedChanges, type SharedChanges, type SharedDoc } from '../logic/live-links.ts';
import { clean, merge, same } from '../logic/merge.ts';
import type { Cube } from '../types.ts';
import { createStore } from './create-store.ts';
import { saveStatus } from './save-status.ts';
import {
  adopt,
  catchUp,
  claimStarter,
  editCube,
  locallySaved,
  onEdit,
  openedCube,
  sharedData,
} from './store.ts';

const MAX_ATTEMPTS = 5;
export const POINT_KEY = 'swu-cube-builder-account';

/** The person's documents in the account. A drive is Firebase on the real page, and a stand-in in the tests. */
export interface CloudDrive {
  /** The settings, and the cubes saved since then. */
  read: (since: number) => Promise<CloudDoc[]>;
  /** Saves all of it or nothing. Gives false if another device saved one of these in between. */
  write: (changes: CloudChange[]) => Promise<boolean>;
  /** The copies of cubes that others can see. */
  readShared: () => Promise<SharedDoc[]>;
  /** Changes the copies that are still shared. The changes are worked out again if a copy changes meanwhile. */
  updateShared: (changesFor: (copies: SharedDoc[]) => SharedChanges) => Promise<void>;
  share: (copy: SharedDoc) => Promise<void>;
  stopSharing: (cubeId: string) => Promise<void>;
  /** Makes a short link's code lead to a cube, if it does not yet. Gives false if it leads somewhere else. */
  claimCode: (code: string, cubeId: string) => Promise<boolean>;
}

// ---------- where this browser and the account last agreed ----------
// All tabs share it, so it is read from storage each time.
// Reading it takes a moment with many cubes, so the result is kept until the text changes.
let lastRead: { text: string | null; point: CloudPoint | null } = { text: null, point: null };

export function getPoint(): CloudPoint | null {
  try {
    const text = localStorage.getItem(POINT_KEY);
    if (text !== lastRead.text) {
      const point: CloudPoint | null = JSON.parse(text ?? 'null');
      // It may be from before a setting existed.
      lastRead = { text, point: point && { ...point, base: clean(point.base) } };
    }
    return lastRead.point;
  } catch {
    return null;
  }
}
export const setPoint = (point: CloudPoint) =>
  localStorage.setItem(POINT_KEY, JSON.stringify(point));
export const forgetPoint = () => localStorage.removeItem(POINT_KEY);

// ---------- syncing ----------
/** The signed-in person's drive, or null. */
let drive: CloudDrive | null = null;
export const currentDrive = () => drive;

/**
 * Takes what is new in the account and, if asked, saves what is new here. Gives up quietly if the person signs out
 * meanwhile, which is why it checks the drive after every wait.
 */
async function exchange(from: CloudDrive, save: boolean): Promise<void> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const docs = await from.read(getPoint()?.since ?? 0);
    const last = getPoint();
    if (drive !== from || !last) {
      return;
    }

    // Combine the account's cubes with the ones here.
    catchUp();
    claimStarter();
    const point = receive(last, docs);
    const merged = merge(ownBase(last, docs), sharedData(), point.base);
    if (!same(merged, sharedData())) {
      adopt(merged);
    }
    setPoint(point); // after the cubes: another tab may read both in between

    // Save what the account does not have yet.
    const changes = changesTo(point, merged);
    if (!save || !changes.length) {
      return;
    }
    setPoint(withSending(point, changes)); // before the wait, as its answer may never come
    const isSaved = await from.write(changes);
    if (drive !== from || !getPoint()) {
      return;
    }
    if (isSaved) {
      setPoint(saved(point, changes, merged));
      return;
    }
    // Another device saved in between. Try again with what it saved.
  }

  throw new Error('Other devices kept saving first');
}

/** Remembers whether shared copies may be behind. It is stored, because the page can be closed before they are updated. */
function markLinks(areLinksBehind: boolean): void {
  const point = getPoint();
  if (point) {
    setPoint({ ...point, areLinksBehind });
  }
}

/** Brings the shared copies up to date with the cubes in the account. If that fails, the cubes are still saved. */
async function updateShared(from: CloudDrive): Promise<void> {
  markLinks(true);
  try {
    await from.updateShared((copies) => {
      const point = getPoint();
      return drive === from && point ? sharedChanges(point, copies) : { write: [], remove: [] };
    });
    if (drive === from) {
      markLinks(false);
    }
  } catch (error) {
    console.warn('Updating shared cubes failed:', error);
  }
}

/** None if nobody is signed in. With linksBehind, the cubes are saved, but share links may show an older version. */
type CloudState = 'none' | 'saved' | 'linksBehind' | 'unsaved' | 'saving';
export const cloudStore = createStore<CloudState>('none');

/**
 * The open cube as the account last had it. A cube that was never saved there goes back to how it came into this
 * browser. Gives nothing until the account is reached, because the copy in this browser may be older than the account's.
 */
const savedInAccount = (point: CloudPoint) =>
  drive
    ? (point.base.cubes.find((cube) => cube.id === openedCube().id) ?? locallySaved())
    : undefined;

/** The open cube as it was last saved, if it has changed since: in the account, or else in this browser. */
export function savedCopy(): Cube | null {
  const point = getPoint();
  const copy = point ? savedInAccount(point) : locallySaved();
  return copy && !same(copy, openedCube()) ? copy : null;
}

/** Puts the open cube back to that copy. */
export function resetCube(): void {
  catchUp();
  const copy = savedCopy();
  if (copy) {
    editCube(copy, 'Unsaved changes reset');
  }
}

/** Works out whether the account has everything. Undoing a change can make that true again. */
function compare(): CloudState {
  const point = getPoint();
  if (!drive || !point) {
    return 'none';
  }
  if (changesTo(point, sharedData()).length) {
    return 'unsaved';
  }
  return point.areLinksBehind ? 'linksBehind' : 'saved';
}

/** Shows whether everything is saved. */
function show(): void {
  const state = compare();
  cloudStore.set(state);
  if (state === 'saved') {
    saveStatus.set('Saved to your account.');
  } else if (state === 'linksBehind') {
    saveStatus.set(
      'Saved to your account, but your share links may still show an older version. Press Save choices to try again.',
    );
  } else if (state === 'unsaved') {
    saveStatus.set('You have changes that are not saved to your account yet.');
  }
}

const showIfIdle = () => {
  if (cloudStore.get() !== 'saving') {
    show();
  }
};

/** What to tell the person when saving or reading fails. */
function explain(error: unknown): string {
  const code = String((error as { code?: unknown } | null)?.code);
  if (code.includes('resource-exhausted')) {
    return 'The free daily limit for accounts is used up. Your changes are kept in this browser. Save them tomorrow.';
  }
  if (error instanceof DOMException && error.name === 'QuotaExceededError') {
    return 'This browser has no room left to keep track of your account. Export your cubes, and clear some space.';
  }
  return 'Could not reach your account. Your changes are kept in this browser. Try saving again later.';
}

// Only one sync runs at a time. One that is asked for meanwhile makes the running one go around again.
let running: Promise<boolean> | null = null;
let again = false;
let saveWanted = false;

async function run(): Promise<boolean> {
  const from = drive;
  if (!from) {
    return false;
  }
  try {
    do {
      const save = saveWanted;
      again = false;
      saveWanted = false;
      if (save) {
        cloudStore.set('saving');
        saveStatus.set('Saving to your account…');
      }
      await exchange(from, save);
      if (save && drive === from) {
        await updateShared(from);
      }
    } while (again && drive === from);

    if (drive !== from) {
      return false;
    }
    show();
    return cloudStore.get() !== 'unsaved';
  } catch (error) {
    if (drive !== from) {
      return false;
    }
    console.warn('Syncing failed:', error);
    cloudStore.set(compare());
    saveStatus.set(explain(error));
    return false;
  } finally {
    saveWanted = false;
  }
}

/** Tells whether the account has everything once it is done. */
function sync(save: boolean): Promise<boolean> {
  saveWanted ||= save;
  if (running) {
    again = true;
  } else {
    running = run().finally(() => {
      running = null;
    });
  }

  return running;
}

/** Saves to the account. */
export const saveToCloud = () => sync(true);
/** Takes what other devices saved, without saving anything. */
export const checkCloud = () => sync(false);

/** Starts using a person's documents, and saves to them at once if asked. */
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

  const checkIfVisible = () => {
    if (drive && !document.hidden) {
      void checkCloud();
    }
  };
  document.addEventListener('visibilitychange', checkIfVisible);
  window.addEventListener('online', checkIfVisible);
}
