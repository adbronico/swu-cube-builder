// The only file that talks to Firebase. It is loaded once someone signs in, so that everyone else's page stays light.
// Which documents a person may read and change is decided by conf/firestore.rules, not here.
import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, browserLocalPersistence, browserPopupRedirectResolver, deleteUser, indexedDBLocalPersistence, initializeAuth, onAuthStateChanged, reauthenticateWithPopup, signInWithPopup, signOut as signOutOfFirebase } from 'firebase/auth';
import { Timestamp, collection, doc, getDoc, getDocs, getFirestore, orderBy, query, runTransaction, serverTimestamp, where, writeBatch, type DocumentSnapshot } from 'firebase/firestore/lite';
import { SETTINGS, type CloudDoc } from '../logic/cloud.ts';
import type { CloudDrive } from './cloud.ts';

/** A save can appear a little later than its time says, so each read looks back further than it has to. */
const LOOK_BACK_MS = 60_000;
const TIMEOUT_MS = 20_000, MAX_BATCH = 400;

const app = initializeApp(JSON.parse(import.meta.env.VITE_FIREBASE_CONFIG!));
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver });
const db = getFirestore(app);

// ---------- the account ----------
export interface User { uid: string; email: string }

/** Calls the listener now, and whenever someone signs in or out, in any tab. */
export function onUser(listener: (user: User | null) => void): Promise<void> {
  onAuthStateChanged(auth, (user) => listener(user && { uid: user.uid, email: user.email ?? 'your account' }));
  return auth.authStateReady();
}

function google(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' }); // so that a shared computer asks which one
  return provider;
}
export const signIn = () => signInWithPopup(auth, google());
export const signOut = () => signOutOfFirebase(auth);
/** Google asks who it is again before an account can be deleted. */
export const confirmUser = () => reauthenticateWithPopup(auth.currentUser!, google());

/** Deletes everything that is stored about the person. */
export async function deleteAccount(): Promise<void> {
  const user = auth.currentUser!, { docs } = await getDocs(cubesOf(user.uid));
  const refs = [...docs.map((d) => d.ref), settingsOf(user.uid)];
  for (let i = 0; i < refs.length; i += MAX_BATCH) {
    const batch = writeBatch(db);
    for (const ref of refs.slice(i, i + MAX_BATCH)) batch.delete(ref);
    await batch.commit();
  }
  await deleteUser(user);
}

// ---------- the documents ----------
const settingsOf = (uid: string) => doc(db, 'users', uid);
const cubesOf = (uid: string) => collection(db, 'users', uid, 'cubes');

function toDoc(id: string, snapshot: DocumentSnapshot): CloudDoc {
  const { rev, data, deleted, updated } = snapshot.data()!;
  return { id, rev, data, deleted: deleted === true, updated: updated.toMillis() };
}

function inTime<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Timed out')), TIMEOUT_MS); });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

export function driveFor(uid: string): CloudDrive {
  const refTo = (id: string) => (id === SETTINGS ? settingsOf(uid) : doc(cubesOf(uid), id));
  return {
    read: (since) => inTime((async () => {
      const after = Timestamp.fromMillis(Math.max(0, since - LOOK_BACK_MS));
      const [settings, cubes] = await Promise.all([getDoc(settingsOf(uid)), getDocs(query(cubesOf(uid), where('updated', '>', after), orderBy('updated')))]);
      return [...(settings.exists() ? [toDoc(SETTINGS, settings)] : []), ...cubes.docs.map((d) => toDoc(d.id, d))];
    })()),
    write: (changes) => inTime(runTransaction(db, async (transaction) => {
      const current = await Promise.all(changes.map(({ id }) => transaction.get(refTo(id))));
      if (current.some((snapshot, i) => (snapshot.data()?.rev ?? 0) !== changes[i].rev - 1)) return false;
      for (const { id, rev, data, deleted } of changes) {
        transaction.set(refTo(id), { rev, data, updated: serverTimestamp(), ...(id === SETTINGS ? {} : { deleted }) });
      }
      return true;
    })),
  };
}
