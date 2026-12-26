// Tries to get around conf/firestore.rules. Needs Firebase's emulator, which stands in for the real database: npm run test-rules
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Timestamp,
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import fs from 'node:fs';
import path from 'node:path';
import { after, beforeEach, test } from 'node:test';

const env = await initializeTestEnvironment({
  projectId: 'demo-swu-cube-builder',
  firestore: {
    rules: fs.readFileSync(path.join(import.meta.dirname, '../../conf/firestore.rules'), 'utf8'),
  },
});
const ann = env.authenticatedContext('ann').firestore();
const bob = env.authenticatedContext('bob').firestore();
const visitor = env.unauthenticatedContext().firestore();
const ANN = 'users/ann';
const CUBE = 'users/ann/cubes/one';
/** A cube's document, as the page would save it. */
const cube = (rev = 1, change = {}) => ({
  rev,
  data: '{}',
  deleted: false,
  updated: serverTimestamp(),
  ...change,
});
const settings = (rev = 1, change = {}) => ({
  rev,
  data: '{}',
  updated: serverTimestamp(),
  ...change,
});

const SHARED = 'users/ann/shared/one';
const shared = (rev = 1, change = {}) => ({
  rev,
  data: '{}',
  withNotes: false,
  updated: serverTimestamp(),
  ...change,
});

beforeEach(async () => {
  await env.clearFirestore();
  await assertSucceeds(setDoc(doc(ann, CUBE), cube()));
  await assertSucceeds(setDoc(doc(ann, ANN), settings()));
});
after(() => env.cleanup());

test('people can read, save and delete their own', async () => {
  await assertSucceeds(getDoc(doc(ann, CUBE)));
  await assertSucceeds(getDocs(collection(ann, 'users/ann/cubes')));
  await assertSucceeds(getDoc(doc(ann, ANN)));
  await assertSucceeds(getDoc(doc(ann, 'users/ann/cubes/not-there-yet')));
  await assertSucceeds(setDoc(doc(ann, CUBE), cube(2, { deleted: true, data: '' })));
  await assertSucceeds(setDoc(doc(ann, ANN), settings(2)));
  await assertSucceeds(deleteDoc(doc(ann, CUBE)));
  await assertSucceeds(deleteDoc(doc(ann, ANN)));
});

for (const [who, db] of [
  ['someone else', bob],
  ['a visitor', visitor],
] as const) {
  test(`${who} cannot read, change, add or delete anything`, async () => {
    await assertFails(getDoc(doc(db, CUBE)));
    await assertFails(getDoc(doc(db, ANN)));
    await assertFails(getDocs(collection(db, 'users/ann/cubes')));
    await assertFails(setDoc(doc(db, CUBE), cube(2)));
    await assertFails(updateDoc(doc(db, CUBE), { rev: 2, updated: serverTimestamp() }));
    await assertFails(setDoc(doc(db, 'users/ann/cubes/new'), cube()));
    await assertFails(setDoc(doc(db, ANN), settings(2)));
    await assertFails(deleteDoc(doc(db, CUBE)));
    await assertFails(deleteDoc(doc(db, ANN)));
  });
}

test("nobody can list the accounts, or search through everyone's cubes", async () => {
  for (const db of [ann, bob, visitor]) {
    await assertFails(getDocs(collection(db, 'users')));
    await assertFails(getDocs(collectionGroup(db, 'cubes')));
  }
});

test('nothing can be stored anywhere else', async () => {
  for (const place of ['other/x', 'users/ann/other/x', 'users/ann/cubes/one/more/x']) {
    await assertFails(setDoc(doc(ann, place), cube()));
    await assertFails(getDoc(doc(ann, place)));
  }
});

test('an old copy cannot overwrite a newer one', async () => {
  await assertSucceeds(setDoc(doc(ann, CUBE), cube(2)));
  for (const rev of [0, 1, 2, 4, 2.5, '3', null]) {
    await assertFails(setDoc(doc(ann, CUBE), cube(3, { rev })));
  }
  await assertFails(setDoc(doc(ann, 'users/ann/cubes/new'), cube(5)));
});

test('only the expected fields, types and sizes are accepted', async () => {
  const wrong = [
    { extra: 1 },
    { data: { a: 1 } },
    { data: 5 },
    { data: 'x'.repeat(300_001) },
    { deleted: 'no' },
    { updated: 'today' },
    { updated: Timestamp.fromMillis(0) },
  ];
  for (const change of wrong) {
    await assertFails(setDoc(doc(ann, CUBE), cube(2, change)));
  }
  await assertFails(setDoc(doc(ann, CUBE), { rev: 2, data: '{}', updated: serverTimestamp() }));
  await assertFails(setDoc(doc(ann, `users/ann/cubes/${'x'.repeat(101)}`), cube()));
  await assertFails(setDoc(doc(ann, ANN), settings(2, { deleted: false })));
  await assertSucceeds(setDoc(doc(ann, CUBE), cube(2, { data: 'x'.repeat(300_000) })));
});

test('everyone can read a shared cube by its link, until its owner stops sharing it', async () => {
  for (const db of [ann, bob, visitor]) {
    await assertSucceeds(getDoc(doc(db, SHARED))); // not there yet, which the page must be able to tell
  }
  await assertSucceeds(setDoc(doc(ann, SHARED), shared()));
  for (const db of [ann, bob, visitor]) {
    await assertSucceeds(getDoc(doc(db, SHARED)));
  }
  await assertFails(getDoc(doc(visitor, CUBE))); // sharing the copy does not open the cube itself
  await assertSucceeds(getDocs(collection(ann, 'users/ann/shared')));
  await assertSucceeds(deleteDoc(doc(ann, SHARED)));
});

test('others cannot list, change, add or stop shared cubes', async () => {
  await assertSucceeds(setDoc(doc(ann, SHARED), shared()));
  for (const db of [bob, visitor]) {
    await assertFails(getDocs(collection(db, 'users/ann/shared')));
    await assertFails(getDocs(collectionGroup(db, 'shared')));
    await assertFails(setDoc(doc(db, SHARED), shared(2)));
    await assertFails(setDoc(doc(db, 'users/ann/shared/new'), shared()));
    await assertFails(deleteDoc(doc(db, SHARED)));
  }
});

test('a shared cube only takes the expected fields, and never an older version', async () => {
  await assertSucceeds(setDoc(doc(ann, SHARED), shared(3)));
  await assertSucceeds(setDoc(doc(ann, SHARED), shared(3, { withNotes: true })));
  await assertSucceeds(setDoc(doc(ann, SHARED), shared(5)));
  const wrong = [
    { rev: 4 },
    { rev: '6' },
    { extra: 1 },
    { data: 5 },
    { data: 'x'.repeat(300_001) },
    { withNotes: 'no' },
    { updated: Timestamp.fromMillis(0) },
  ];
  for (const change of wrong) {
    await assertFails(setDoc(doc(ann, SHARED), shared(6, change)));
  }
  await assertFails(setDoc(doc(ann, 'users/ann/shared/new'), shared(0)));
});

const LINK = 'links/abcdEF12';
const link = (change = {}) => ({ uid: 'ann', cubeId: 'one', ...change });

test('everyone can look up a short link, but nobody can list them', async () => {
  for (const db of [ann, bob, visitor]) {
    await assertSucceeds(getDoc(doc(db, LINK))); // not there yet, which the page must be able to tell
  }
  await assertSucceeds(setDoc(doc(ann, LINK), link()));
  for (const db of [ann, bob, visitor]) {
    await assertSucceeds(getDoc(doc(db, LINK)));
    await assertFails(getDocs(collection(db, 'links')));
  }
  await assertFails(getDoc(doc(visitor, CUBE))); // a link opens nothing that is not shared
});

test('a short link only leads to a cube of whoever made it, and never changes', async () => {
  for (const db of [bob, visitor]) {
    await assertFails(setDoc(doc(db, LINK), link()));
  }
  await assertSucceeds(setDoc(doc(ann, LINK), link()));
  await assertFails(setDoc(doc(ann, LINK), link({ cubeId: 'two' })));
  for (const db of [bob, visitor]) {
    await assertFails(setDoc(doc(db, LINK), link({ uid: 'bob' })));
    await assertFails(deleteDoc(doc(db, LINK)));
  }
  await assertSucceeds(deleteDoc(doc(ann, LINK)));
  await assertSucceeds(deleteDoc(doc(ann, LINK))); // deleting an account tries all of its cubes
  await assertFails(deleteDoc(doc(visitor, LINK)));
});

test('a short link only takes the expected fields and codes', async () => {
  for (const change of [{ extra: 1 }, { cubeId: 5 }, { cubeId: 'x'.repeat(101) }, { uid: 5 }]) {
    await assertFails(setDoc(doc(ann, LINK), link(change)));
  }
  await assertFails(setDoc(doc(ann, LINK), { uid: 'ann' }));
  for (const code of ['short', 'much-too-long', 'abc-EF12']) {
    await assertFails(setDoc(doc(ann, `links/${code}`), link()));
  }
});

const SYNERGY = 'site/synergy';
/** Makes someone an editor, as by hand in the Firebase console. */
const addEditor = (uid: string) =>
  env.withSecurityRulesDisabled((context) =>
    setDoc(doc(context.firestore(), `editors/${uid}`), {}),
  );

test('everyone can read the synergy groups, but only an editor can change them', async () => {
  await assertFails(setDoc(doc(ann, SYNERGY), settings()));
  await addEditor('ann');
  await assertSucceeds(setDoc(doc(ann, SYNERGY), settings()));
  for (const db of [ann, bob, visitor]) {
    await assertSucceeds(getDoc(doc(db, SYNERGY)));
  }
  for (const db of [bob, visitor]) {
    await assertFails(setDoc(doc(db, SYNERGY), settings(2)));
    await assertFails(updateDoc(doc(db, SYNERGY), { rev: 2, updated: serverTimestamp() }));
    await assertFails(deleteDoc(doc(db, SYNERGY)));
  }
  await assertFails(setDoc(doc(ann, SYNERGY), settings(1))); // an old copy
  await assertFails(setDoc(doc(ann, SYNERGY), settings(2, { extra: 1 })));
  await assertFails(setDoc(doc(ann, 'site/other'), settings()));
});

test('nobody can make themselves an editor, or see who is one', async () => {
  await addEditor('ann');
  await assertSucceeds(getDoc(doc(ann, 'editors/ann')));
  await assertSucceeds(getDoc(doc(bob, 'editors/bob'))); // tells that they are not
  for (const db of [ann, bob, visitor]) {
    await assertFails(setDoc(doc(db, 'editors/bob'), {}));
    await assertFails(getDocs(collection(db, 'editors')));
    await assertFails(deleteDoc(doc(db, 'editors/ann')));
  }
  await assertFails(getDoc(doc(bob, 'editors/ann')));
  // Being an editor gives nothing else.
  await assertFails(getDoc(doc(ann, 'users/bob')));
});
