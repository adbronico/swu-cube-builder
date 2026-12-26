// Signing in and out. It is optional: without an account, cubes stay in this browser.
import { newPoint } from '../logic/cloud.ts';
import {
  POINT_KEY,
  cloudStore,
  forgetPoint,
  getPoint,
  saveToCloud,
  setPoint,
  startCloud,
  stopCloud,
  watchForChanges,
} from './cloud.ts';
import { createStore } from './create-store.ts';
import type { User } from './firebase.ts';
import { BROWSER_ONLY, saveStatus } from './save-status.ts';
import { forgetUndo, resetCubes } from './store.ts';
import { toast } from './toast.ts';

export type Account =
  /** This version of the page has no accounts, as at home. */
  | { status: 'off' }
  | { status: 'signedOut' }
  | { status: 'loading' }
  | { status: 'signedIn'; email: string }
  /** Google ended the sign-in. The cubes here are still that person's. */
  | { status: 'expired'; email: string };
export const accountStore = createStore<Account>({ status: 'off' });

/** Whether the signed-in person may change the synergy groups. The access rules have the last word. */
export const isEditorStore = createStore(false);

type Firebase = typeof import('./firebase.ts');
let loading: Promise<Firebase> | null = null;
export function loadFirebase(): Promise<Firebase> {
  loading ??= import('./firebase.ts').then(async (firebase) => {
    await firebase.onUser((user) => userChanged(firebase, user));
    return firebase;
  });
  loading.catch(() => {
    loading = null;
  }); // so that it can be tried again
  return loading;
}

function showSignedOut(): void {
  stopCloud();
  isEditorStore.set(false);
  const point = getPoint();
  accountStore.set(point ? { status: 'expired', email: point.email } : { status: 'signedOut' });
  saveStatus.set(
    point
      ? 'You are signed out. Changes are kept in this browser until you sign in again.'
      : BROWSER_ONLY,
  );
}

function userChanged(firebase: Firebase, user: User | null): void {
  if (!user) {
    showSignedOut();
    return;
  }
  const point = getPoint();
  if (point && point.uid !== user.uid) {
    // never mix two people's cubes
    toast(`The cubes in this browser belong to ${point.email}. Sign in with that account.`);
    void firebase.signOut();
    return;
  }

  if (!point) {
    setPoint(newPoint(user.uid, user.email));
  }
  accountStore.set({ status: 'signedIn', email: user.email });
  void checkEditor(firebase, user.uid);
  void startCloud(firebase.driveFor(user.uid), !point); // the first time, the cubes here are added to the account
}

async function checkEditor(firebase: Firebase, uid: string): Promise<void> {
  try {
    const isEditor = await firebase.isEditor(uid);
    isEditorStore.set(isEditor && getPoint()?.uid === uid); // unless they signed out meanwhile
  } catch (error) {
    console.warn('Could not tell whether this is an editor:', error);
  }
}

export const signIn = async () => {
  await (await loadFirebase()).signIn();
};

/**
 * Takes the cubes out of this browser, as they are in the account. Gives false, and does nothing, if not all are saved
 * there, or if others may still see an older version of a shared cube. Nothing would remember to update that.
 */
export async function signOut(evenIfUnsaved = false): Promise<boolean> {
  const isDone = (await saveToCloud()) && cloudStore.get() !== 'linksBehind';
  if (!isDone && !evenIfUnsaved) {
    return false;
  }
  const { signOut: leave } = await loadFirebase();
  stopCloud();
  forgetPoint();
  resetCubes();
  await leave();
  showSignedOut();
  return true;
}

/** After a sign-in ended: keeps the cubes here, no longer tied to that account. */
export function keepWithoutAccount(): void {
  forgetPoint();
  showSignedOut();
}

/** The cubes stay in this browser. */
export async function deleteAccount(): Promise<void> {
  const firebase = await loadFirebase();
  await firebase.confirmUser();
  await saveToCloud();
  const point = getPoint();
  stopCloud();
  forgetPoint();
  try {
    await firebase.deleteAccount();
  } catch (error) {
    if (point) {
      userChanged(firebase, point);
    }
    throw error;
  }

  showSignedOut();
}

function begin(): void {
  if (!getPoint()) {
    showSignedOut();
    return;
  }
  accountStore.set({ status: 'loading' });
  saveStatus.set('Connecting to your account…');
  loadFirebase().catch(() =>
    saveStatus.set('Could not reach your account. Changes are kept in this browser.'),
  );
}

export function startAccounts(): void {
  watchForChanges();
  begin();
  const retry = () => {
    if (accountStore.get().status === 'loading' && !loading) {
      begin();
    }
  };
  window.addEventListener('online', retry);
  document.addEventListener('visibilitychange', retry);
  window.addEventListener('storage', (event) => {
    // Only when another tab signed in or out.
    if (event.key !== POINT_KEY || Boolean(event.oldValue) === Boolean(event.newValue)) {
      return;
    }
    forgetUndo();
    if (!event.newValue || accountStore.get().status !== 'signedIn') {
      begin();
    }
  });
}
