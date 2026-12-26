// What the page shows instead of the builder: a cube from a share link, or the synergy groups for an editor.
// A shared cube is kept apart from the visitor's own cubes in store.ts, so
// that saving, syncing and undo cannot touch it.
import { fromLiveHash, fromShortHash, isLiveHash } from '../logic/live-links.ts';
import { newId } from '../logic/merge.ts';
import { cubeFromHash, isCubeHash } from '../logic/share.ts';
import type { Cube } from '../types.ts';
import { createStore } from './create-store.ts';
import { closeDialog, dialogStore } from './dialog.ts';
import { readSharedCube } from './live-links.ts';
import { addCube, openedCube } from './store.ts';
import { clearUndoToast, toast } from './toast.ts';

const PREVIEW = '#preview';
const SYNERGY = '#synergy';

export interface SharedCube {
  cube: Cube;
  /** How many of its cards are not in this page's card list. */
  missed: number;
  /** The part of the address that leads to the cube. */
  hash: string;
  /** A snapshot is in the link itself. A live cube comes from its owner's account. A preview is the visitor's own cube. */
  source: 'snapshot' | 'live' | 'preview';
}
/** What is shown instead of the builder. The hash tells one visit from the next. */
export type View =
  | ({ status: 'ready' } & SharedCube)
  | { status: 'synergy'; hash: string }
  | { status: 'loading'; hash: string }
  | { status: 'failed'; hash: string; message: string };
/** Null while the visitor is with their own cubes. */
export const viewStore = createStore<View | null>(null);

const addressWithoutCube = () => location.pathname + location.search;

function show(view: View | null): void {
  // A card's window belongs to the page it was opened from. Others stay, because someone may be typing in them.
  const kind = dialogStore.get()?.kind;
  if (kind === 'details' || kind === 'sharedDetails') {
    closeDialog();
  }
  if (view) {
    clearUndoToast(); // it would change a cube that is not on screen
  }
  viewStore.set(view);
}

function refuseLink(): void {
  history.replaceState(null, '', addressWithoutCube());
  show(null);
  toast('That cube link is incomplete or damaged.');
}

type ReadSharedCube = typeof readSharedCube;

async function showLive(hash: string, read: ReadSharedCube): Promise<void> {
  if (!fromLiveHash(hash) && !fromShortHash(hash)) {
    refuseLink();
    return;
  }
  const loading: View = { status: 'loading', hash };
  show(loading);

  let next: View;
  try {
    const found = await read(hash);
    next = found
      ? { status: 'ready', source: 'live', hash, ...found }
      : { status: 'failed', hash, message: 'This cube is not shared anymore.' };
  } catch (error) {
    console.warn('Reading a shared cube failed:', error);
    const message = 'This cube could not be loaded. Check your connection, or try again later.';
    next = { status: 'failed', hash, message };
  }
  if (viewStore.get() === loading) {
    show(next); // unless the visitor has gone elsewhere meanwhile
  }
}

function readAddress(read: ReadSharedCube): void {
  const { hash } = location;
  if (hash === PREVIEW) {
    const cube = { ...openedCube(), notes: '' };
    show({ status: 'ready', source: 'preview', hash, cube, missed: 0 });
  } else if (hash === SYNERGY) {
    show({ status: 'synergy', hash });
  } else if (isLiveHash(hash)) {
    void showLive(hash, read);
  } else if (isCubeHash(hash)) {
    const found = cubeFromHash(hash);
    if (found) {
      show({ status: 'ready', source: 'snapshot', hash, ...found });
    } else {
      refuseLink();
    }
  } else {
    show(null);
  }
}

/** Shows the cube in the address, now and whenever the address changes: by a pasted link, or the Back button. */
export function followAddress(read: ReadSharedCube = readSharedCube): void {
  readAddress(read);
  window.addEventListener('hashchange', () => readAddress(read));
}

/** Goes to the visitor's own cubes. The Back button returns to the shared one. */
export function showBuilder(): void {
  history.pushState(null, '', addressWithoutCube());
  show(null);
}

/** Adds the shared cube to the visitor's own, and opens it there. */
export function addSharedCube({ cube }: SharedCube): void {
  // Each copy gets an id of its own, because someone can go back and add the same cube again.
  addCube({ ...cube, id: newId() }, `Added ${cube.name}`);
  showBuilder();
}

/** Shows the open cube as others would see it. */
export function previewCube(): void {
  location.hash = PREVIEW;
}

export function openSynergyEditor(): void {
  location.hash = SYNERGY;
}
