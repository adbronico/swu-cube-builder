// The only file that talks to Firebase. It is loaded once someone signs in, so that everyone else's page stays light.
// Which documents a person may read and change is decided by conf/firestore.rules, not here.
import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  deleteUser,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut as signOutOfFirebase,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type DocumentSnapshot,
} from 'firebase/firestore/lite';
import { SETTINGS, type CloudChange, type CloudDoc } from '../logic/cloud.ts';
import { codeFor, type SharedChanges, type SharedDoc } from '../logic/live-links.ts';
import type { CloudDrive } from './cloud.ts';
import type { PublicDoc } from './public-docs.ts';

/** A save can appear a little later than its time says, so each read looks back further than it has to. */
const LOOK_BACK_MS = 60_000;
const TIMEOUT_MS = 20_000;
/** Firestore takes at most 500 changes at once. */
const MAX_BATCH = 400;

const app = initializeApp(JSON.parse(import.meta.env.VITE_FIREBASE_CONFIG!));
const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  popupRedirectResolver: browserPopupRedirectResolver,
});
const db = getFirestore(app);

// ---------- the account ----------
export interface User {
  uid: string;
  email: string;
}

/** Calls the listener now, and whenever someone signs in or out, in any tab. */
export function onUser(listener: (user: User | null) => void): Promise<void> {
  onAuthStateChanged(auth, (user) =>
    listener(user && { uid: user.uid, email: user.email ?? 'your account' }),
  );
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
  // The documents go first: without the account, the access rules would not allow it anymore.
  const user = auth.currentUser!;
  const stored = await Promise.all([getDocs(sharedOf(user.uid)), getDocs(cubesOf(user.uid))]);
  const documents = stored.flatMap(({ docs }) => docs);
  // Any cube may have been shared once, and deleted ones are still listed.
  const cubeIds = [...new Set(documents.map(({ id }) => id))];
  const codes = await Promise.all(cubeIds.map((cubeId) => codeFor({ uid: user.uid, cubeId })));
  const refs = [...codes.map(linkOf), ...documents.map(({ ref }) => ref), settingsOf(user.uid)];
  for (let start = 0; start < refs.length; start += MAX_BATCH) {
    const batch = writeBatch(db);
    for (const ref of refs.slice(start, start + MAX_BATCH)) {
      batch.delete(ref);
    }
    await batch.commit();
  }

  await deleteUser(user);
}

// ---------- the documents ----------
const settingsOf = (uid: string) => doc(db, 'users', uid);
const cubesOf = (uid: string) => collection(db, 'users', uid, 'cubes');
/** Copies of cubes that everyone with the link can read. */
const sharedOf = (uid: string) => collection(db, 'users', uid, 'shared');
/** Tells whose cube a short link leads to. */
const linkOf = (code: string) => doc(db, 'links', code);

function toDoc(id: string, snapshot: DocumentSnapshot): CloudDoc {
  const { rev, data, deleted, updated } = snapshot.data()!;
  return { id, rev, data, deleted: deleted === true, updated: updated.toMillis() };
}

/** Fails if it takes too long. Firebase would keep trying without end. */
function inTime<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error('Timed out')), TIMEOUT_MS);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/** A person's documents. */
export function driveFor(uid: string): CloudDrive {
  return {
    read: (since) => inTime(readSince(uid, since)),
    write: (changes) => inTime(writeAll(uid, changes)),
    readShared: () => inTime(readShared(uid)),
    updateShared: (changesFor) => inTime(updateShared(uid, changesFor)),
    share: (copy) => inTime(share(uid, copy)),
    stopSharing: (cubeId) => inTime(deleteDoc(doc(sharedOf(uid), cubeId))),
    claimCode: (code, cubeId) => inTime(claimCode(uid, code, cubeId)),
  };
}

async function readSince(uid: string, since: number): Promise<CloudDoc[]> {
  const after = Timestamp.fromMillis(Math.max(0, since - LOOK_BACK_MS));
  const [settings, cubes] = await Promise.all([
    getDoc(settingsOf(uid)),
    getDocs(query(cubesOf(uid), where('updated', '>', after), orderBy('updated'))),
  ]);
  const docs = cubes.docs.map((snapshot) => toDoc(snapshot.id, snapshot));
  return settings.exists() ? [toDoc(SETTINGS, settings), ...docs] : docs;
}

/** Gives false, and saves nothing, if another device saved one of these documents first. */
function writeAll(uid: string, changes: CloudChange[]): Promise<boolean> {
  const refTo = (id: string) => (id === SETTINGS ? settingsOf(uid) : doc(cubesOf(uid), id));

  return runTransaction(db, async (transaction) => {
    const snapshots = await Promise.all(changes.map(({ id }) => transaction.get(refTo(id))));
    const isNewest = changes.every(({ rev }, index) => {
      const savedRev = snapshots[index].data()?.rev ?? 0;
      return rev === savedRev + 1;
    });
    if (!isNewest) {
      return false;
    }

    for (const { id, rev, data, deleted } of changes) {
      const fields = { rev, data, updated: serverTimestamp() };
      transaction.set(refTo(id), id === SETTINGS ? fields : { ...fields, deleted });
    }
    return true;
  });
}

function toSharedCopy(snapshot: DocumentSnapshot): SharedDoc {
  const { rev, data, withNotes } = snapshot.data()!;
  return { id: snapshot.id, rev, data, withNotes: withNotes === true };
}
const readShared = async (uid: string) => (await getDocs(sharedOf(uid))).docs.map(toSharedCopy);

/** The access rules refuse a copy that is older than the one that is there. */
const share = (uid: string, { id, ...fields }: SharedDoc) =>
  setDoc(doc(sharedOf(uid), id), { ...fields, updated: serverTimestamp() });

async function claimCode(uid: string, code: string, cubeId: string): Promise<boolean> {
  const link = (await getDoc(linkOf(code))).data();
  if (!link) {
    await setDoc(linkOf(code), { uid, cubeId });
    return true;
  }
  return link.uid === uid && link.cubeId === cubeId;
}

async function updateShared(
  uid: string,
  changesFor: (copies: SharedDoc[]) => SharedChanges,
): Promise<void> {
  const { write, remove } = changesFor(await readShared(uid));
  const refs = [...write.map(({ id }) => id), ...remove].map((id) => doc(sharedOf(uid), id));
  if (!refs.length) {
    return;
  }

  // The person may stop sharing a cube or its notes at this moment, on any device. The transaction starts over if a copy
  // changes before it is done, so that it never brings back what they just took away.
  await runTransaction(db, async (transaction) => {
    const snapshots = await Promise.all(refs.map((ref) => transaction.get(ref)));
    const copies = snapshots.filter((snapshot) => snapshot.exists()).map(toSharedCopy);
    const changes = changesFor(copies);
    for (const { id, ...fields } of changes.write) {
      transaction.set(doc(sharedOf(uid), id), { ...fields, updated: serverTimestamp() });
    }
    for (const id of changes.remove) {
      transaction.delete(doc(sharedOf(uid), id));
    }
  });
}

// ---------- the synergy groups ----------
/** Whether someone may change the groups. Editors are added by hand, in the Firebase console. */
export const isEditor = async (uid: string) =>
  (await inTime(getDoc(doc(db, 'editors', uid)))).exists();

/** Gives false, and saves nothing, if another device saved them first. */
export function saveGroups({ rev, data }: PublicDoc): Promise<boolean> {
  const ref = doc(db, 'site', 'synergy');
  return inTime(
    runTransaction(db, async (transaction) => {
      const saved = await transaction.get(ref);
      if ((saved.data()?.rev ?? 0) !== rev - 1) {
        return false;
      }
      transaction.set(ref, { rev, data, updated: serverTimestamp() });
      return true;
    }),
  );
}
