// Syncing with an account, with a stand-in for the database that several devices share.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { byId } from '../src/logic/cards.ts';
import {
  SETTINGS,
  changesTo,
  newPoint,
  receive,
  saved,
  type CloudChange,
  type CloudDoc,
} from '../src/logic/cloud.ts';
import { cycleCard, saveChoices } from '../src/logic/cube.ts';
import { freshCube } from '../src/logic/merge.ts';
import { sharedChanges, type SharedChanges, type SharedDoc } from '../src/logic/live-links.ts';
import type { CloudDrive } from '../src/state/cloud.ts';
import type { Cube } from '../src/types.ts';
import { fakeStorage } from './helpers.ts';

fakeStorage();
const store = await import('../src/state/store.ts');
const cloud = await import('../src/state/cloud.ts');
const { readLiveLink, shareLive, shareNotes, stopSharing } =
  await import('../src/state/live-links.ts');
const { saveStatus } = await import('../src/state/save-status.ts');
const { signOut } = await import('../src/state/account.ts');

const sortedNames = (cubes: Pick<Cube, 'name'>[]) => cubes.map((cube) => cube.name).sort();

/** Works as conf/firestore.rules and the real one do: saves all or nothing, and only with the next number. */
class FakeAccount implements CloudDrive {
  docs = new Map<string, CloudDoc>();
  clock = 0;
  writes: CloudChange[][] = [];
  /** Runs once, in the middle of the next save. */
  beforeWrite: (() => void) | null = null;
  /** Whether saves arrive without the browser hearing of it, as when the connection drops. */
  losesAnswers = false;

  read = async (since: number) =>
    [...this.docs.values()].filter((doc) => doc.id === SETTINGS || doc.updated > since);

  write = async (changes: CloudChange[]) => {
    this.beforeWrite?.();
    this.beforeWrite = null;
    if (changes.some(({ id, rev }) => (this.docs.get(id)?.rev ?? 0) !== rev - 1)) {
      return false;
    }
    this.clock++;
    this.writes.push(changes);
    for (const change of changes) {
      this.docs.set(change.id, { ...change, updated: this.clock });
    }
    if (this.losesAnswers) {
      throw new Error('no answer');
    }
    return true;
  };

  shared = new Map<string, SharedDoc>();
  refusesShared = false;
  readShared = async () => [...this.shared.values()];
  updateShared = async (changesFor: (copies: SharedDoc[]) => SharedChanges) => {
    if (this.refusesShared) {
      throw new Error('refused');
    }
    const { write, remove } = changesFor(await this.readShared());
    await Promise.all(write.map(this.share));
    await Promise.all(remove.map(this.stopSharing));
  };
  share = async (copy: SharedDoc) => {
    assert.ok(copy.rev >= (this.shared.get(copy.id)?.rev ?? 1), 'an older copy is refused');
    this.shared.set(copy.id, copy);
  };
  stopSharing = async (id: string) => {
    this.shared.delete(id);
  };
  /** Whose cube each short link leads to. */
  codes = new Map<string, string>();
  claimCode = async (code: string, cubeId: string) => {
    this.codes.set(code, this.codes.get(code) ?? cubeId);
    return this.codes.get(code) === cubeId;
  };
  /** What a visitor with the link sees. */
  sharedCube = (id: string) => JSON.parse(this.shared.get(id)!.data);

  cubes = (): Cube[] =>
    [...this.docs.values()]
      .filter((doc) => doc.id !== SETTINGS && !doc.deleted)
      .map((doc) => JSON.parse(doc.data));
}

/** Another device, with its own cubes and its own idea of what the account holds. */
class Device {
  point = newPoint('ann', 'ann@example.com');
  account: FakeAccount;
  constructor(from: FakeAccount) {
    this.account = from;
  }

  /** Takes what is new in the account, changes the cubes, and saves them. */
  async edit(change: (cubes: Cube[]) => Cube[]) {
    await this.refresh();
    const next = { ...this.point.base, cubes: change(this.point.base.cubes) };
    const changes = changesTo(this.point, next);
    assert.ok(await this.account.write(changes));
    this.point = saved(this.point, changes, next);
  }
  async refresh() {
    this.point = receive(this.point, await this.account.read(this.point.since));
  }
  names = () => sortedNames(this.point.base.cubes);
}

/** The names of the cubes in this browser. */
const names = () => sortedNames(store.sharedData().cubes);
const openByName = (name: string) =>
  store.openCube(store.sharedData().cubes.findIndex((cube) => cube.name === name));

let account: FakeAccount;
const signIn = () => {
  cloud.setPoint(newPoint('ann', 'ann@example.com'));
  return cloud.startCloud(account, true);
};
beforeEach(() => {
  cloud.stopCloud();
  cloud.forgetPoint();
  store.resetCubes();
  account = new FakeAccount();
});

test('the first sign-in adds the cubes of this browser to the account, and keeps those already there', async () => {
  await new Device(account).edit((cubes) => [...cubes, freshCube('From the phone', ['a'])]);
  store.newCube('From this browser');
  assert.ok(await signIn());
  assert.deepEqual(names(), ['From the phone', 'From this browser']);
  assert.deepEqual(sortedNames(account.cubes()), names());
});

test('the empty starter cube is not saved until it is used, and then never mixes with another one', async () => {
  await signIn();
  assert.equal(account.docs.size, 0);
  store.editCube({ cards: ['a'] });
  await cloud.saveToCloud();
  assert.equal(account.docs.size, 1);
  assert.ok(!account.docs.has('default'));

  store.undo();
  await cloud.saveToCloud();
  assert.deepEqual(store.openedCube().cards, []);
  assert.equal(store.sharedData().cubes.length, 1);
});

test('a starter cube that only has its settings changed is kept', async () => {
  await new Device(account).edit(() => [freshCube('Theirs', ['a'])]);
  store.editCube({ aspects: ['command'] });
  await signIn();
  assert.deepEqual(names(), ['My cube', 'Theirs']);
});

test('only what changed is saved, and only when asked, but changes from other devices still arrive', async () => {
  store.newCube('Untouched');
  store.newCube('Mine');
  await signIn();
  cloud.watchForEdits();
  store.editCube({ cards: ['a'] });
  assert.equal(cloud.cloudStore.get(), 'unsaved');
  store.undo();
  assert.equal(cloud.cloudStore.get(), 'saved');

  store.editCube({ cards: ['a'] });
  await new Device(account).edit((cubes) => [...cubes, freshCube('From the phone', ['b'])]);
  const writesBefore = account.writes.length;
  await cloud.checkCloud();
  assert.deepEqual(names(), ['From the phone', 'Mine', 'Untouched']);
  assert.equal(account.writes.length, writesBefore);
  assert.equal(cloud.cloudStore.get(), 'unsaved');

  assert.ok(await cloud.saveToCloud());
  assert.equal(cloud.cloudStore.get(), 'saved');
  assert.deepEqual(
    account.writes.at(-1)!.map(({ data }) => JSON.parse(data).name),
    ['Mine'],
  );
  await cloud.saveToCloud();
  assert.equal(account.writes.length, writesBefore + 1);
});

test('a change made while saving is not reported as saved', async () => {
  store.newCube('Mine');
  await signIn();
  store.editCube({ cards: ['a'] });
  account.beforeWrite = () => store.editCube({ cards: ['a', 'late'] });
  assert.equal(await cloud.saveToCloud(), false);
  assert.equal(cloud.cloudStore.get(), 'unsaved');
  assert.ok(await cloud.saveToCloud());
});

test('resetting puts only the open cube back to its saved copy, and can be undone', async () => {
  store.newCube('Other');
  store.newCube('Mine');
  store.editCube({ cards: ['a'], out: { b: true } });
  await signIn();
  assert.equal(cloud.savedCopy(), null);

  store.editCube({ name: 'Renamed', cards: ['c'], out: { d: false } });
  openByName('Other');
  store.editCube({ notes: 'keep' });
  openByName('Renamed');
  cloud.resetCube();
  const { name, cards, out } = store.openedCube();
  assert.deepEqual({ name, cards, out }, { name: 'Mine', cards: ['a'], out: { b: true } });

  store.undo();
  assert.equal(store.openedCube().name, 'Renamed');
  openByName('Other');
  assert.equal(store.openedCube().notes, 'keep');
});

test('a cube that was never saved to the account can be reset to how it was added', async () => {
  await signIn();
  store.newCube('Never saved');
  assert.equal(cloud.savedCopy(), null);

  store.editCube({ cards: ['a'] });
  assert.equal(cloud.cloudStore.get(), 'unsaved');
  cloud.resetCube();
  const { name, cards } = store.openedCube();
  assert.deepEqual({ name, cards }, { name: 'Never saved', cards: [] });

  // Once the account has the cube, a reset goes back to that copy.
  store.editCube({ cards: ['b'] });
  assert.ok(await cloud.saveToCloud());
  store.editCube({ cards: ['b', 'c'] });
  cloud.resetCube();
  assert.deepEqual(store.openedCube().cards, ['b']);
});

test('changes from two devices to one cube are combined, even if the other saves in the middle', async () => {
  store.newCube('Shared');
  store.editCube({ cards: ['a', 'b'] });
  await signIn();
  store.editCube((cube) => ({ ...cube, cards: [...cube.cards, 'mine'] }));
  account.beforeWrite = () => {
    const [doc] = account.docs.values();
    const theirs = { ...JSON.parse(doc.data), cards: ['b', 'theirs'] };
    const updated = ++account.clock;
    account.docs.set(doc.id, { ...doc, rev: doc.rev + 1, updated, data: JSON.stringify(theirs) });
  };
  assert.ok(await cloud.saveToCloud());
  assert.deepEqual(store.openedCube().cards.toSorted(), ['b', 'mine', 'theirs']);
  assert.deepEqual(account.cubes()[0].cards.toSorted(), ['b', 'mine', 'theirs']);
});

test('a deleted cube goes from the other devices, and undo brings it back everywhere', async () => {
  store.newCube('Keep');
  store.newCube('Drop');
  await signIn();
  const phone = new Device(account);
  await phone.refresh();
  store.deleteCube();
  await cloud.saveToCloud();
  await phone.refresh();
  assert.deepEqual(phone.names(), ['Keep']);

  store.undo();
  await cloud.saveToCloud();
  await phone.refresh();
  assert.deepEqual(phone.names(), ['Drop', 'Keep']);

  await phone.edit((cubes) => cubes.filter((cube) => cube.name !== 'Drop'));
  await cloud.saveToCloud();
  assert.deepEqual(names(), ['Keep']);
});

test('changes made while the account cannot be reached are saved later', async () => {
  store.newCube('Offline');
  const { read } = account;
  const { warn } = console;
  account.read = () => Promise.reject(new Error('offline'));
  console.warn = () => {}; // it is expected here
  assert.equal(await signIn(), false);
  console.warn = warn;
  assert.ok(names().includes('Offline'));

  account.read = read;
  assert.ok(await cloud.saveToCloud());
  assert.deepEqual(sortedNames(account.cubes()), ['Offline']);
});

test('a browser without room says so, and does not blame the connection', async () => {
  store.newCube('Mine');
  await signIn();
  store.editCube({ cards: ['a'] });
  const { setItem } = localStorage;
  const { warn } = console;
  console.warn = () => {}; // it is expected here
  localStorage.setItem = () => {
    throw new DOMException('Full', 'QuotaExceededError');
  };
  assert.equal(await cloud.saveToCloud(), false);
  localStorage.setItem = setItem;
  console.warn = warn;
  assert.match(saveStatus.get(), /no room left/);
  assert.ok(await cloud.saveToCloud()); // once there is room again
});

/** Saves, but the browser never hears that it arrived. */
async function saveWithoutAnswer() {
  const { warn } = console;
  console.warn = () => {}; // it is expected here
  account.losesAnswers = true;
  assert.equal(await cloud.saveToCloud(), false);
  account.losesAnswers = false;
  console.warn = warn;
}

test('a ruled-out card stays ruled out when an earlier save arrived without an answer', async () => {
  store.newCube('Mine');
  store.editCube({ cards: ['kept'] });
  await signIn();
  store.editCube((cube) => cycleCard(cube, byId.get('vanquish')!)); // in the cube
  await saveWithoutAnswer();
  store.editCube((cube) => cycleCard(cube, byId.get('vanquish')!)); // ruled out
  store.editCube(saveChoices);

  await cloud.checkCloud();
  assert.deepEqual(store.openedCube().out, { vanquish: true });
  assert.ok(await cloud.saveToCloud());
  const [{ cards, out }] = account.cubes();
  assert.deepEqual({ cards, out }, { cards: ['kept'], out: { vanquish: true } });
  assert.deepEqual(cloud.getPoint()!.sending, []);
});

test('a new cube is not doubled, and a deleted one can come back, after a save without an answer', async () => {
  store.newCube('Keep');
  await signIn();
  store.newCube('New');
  await saveWithoutAnswer();
  store.editCube({ cards: ['a'] });
  assert.ok(await cloud.saveToCloud());
  assert.deepEqual(names(), ['Keep', 'New']);

  store.deleteCube();
  await saveWithoutAnswer();
  store.undo();
  assert.ok(await cloud.saveToCloud());
  assert.deepEqual(names(), ['Keep', 'New']);
  assert.deepEqual(sortedNames(account.cubes()), ['Keep', 'New']);
});

test('changes from another device still arrive after a save that never reached the account', async () => {
  store.newCube('Shared');
  store.editCube({ cards: ['a'] });
  await signIn();
  store.editCube({ cards: ['a', 'mine'] });
  const { write } = account;
  account.write = async () => {
    throw new Error('not reached');
  };
  await saveWithoutAnswer();
  account.write = write;
  await new Device(account).edit(([cube]) => [{ ...cube, cards: ['a', 'theirs'] }]);
  assert.ok(await cloud.saveToCloud());
  assert.deepEqual(account.cubes()[0].cards.toSorted(), ['a', 'mine', 'theirs']);
});

test('nothing is taken from or saved to an account after signing out in the middle', async () => {
  await new Device(account).edit(() => [freshCube('Private', ['a'])]);
  store.newCube('Not theirs');
  const { read } = account;
  account.read = async (since) => {
    const docs = await read(since);
    cloud.stopCloud();
    cloud.forgetPoint();
    return docs;
  };
  assert.equal(await signIn(), false);
  assert.ok(!names().includes('Private'));
  assert.deepEqual(sortedNames(account.cubes()), ['Private']);
});

test('damaged documents do not break anything', () => {
  const docWith = (id: string, data: string): CloudDoc => ({
    id,
    data,
    rev: 1,
    updated: 1,
    deleted: false,
  });
  const { base } = receive(newPoint('ann', ''), [
    docWith('a', '{'),
    docWith('b', 'null'),
    docWith('c', '{"cards":5}'),
    docWith(SETTINGS, '[]'),
    docWith('d', JSON.stringify({ ...freshCube('Good'), id: 'other' })),
  ]);
  assert.deepEqual(
    base.cubes.map(({ id, name }) => ({ id, name })),
    [{ id: 'd', name: 'Good' }],
  );
});

test('a cube saved before a setting existed does not count as changed after an update', async () => {
  store.newCube('Older');
  await signIn();
  const point = cloud.getPoint()!;
  const cubes = point.base.cubes.map(({ singleton: _singleton, copies: _copies, ...cube }) => cube);
  const older = { ...point, base: { ...point.base, cubes } };
  localStorage.setItem(cloud.POINT_KEY, JSON.stringify(older));
  assert.deepEqual(changesTo(cloud.getPoint()!, store.sharedData()), []);
});

test('a share link shows each save, but nothing before it, and stops when the owner says so', async () => {
  store.newCube('Shared');
  store.editCube({ cards: ['vanquish'], notes: 'Private', out: { 'open-fire': false } });
  await signIn();
  const { id } = store.openedCube();
  assert.equal(await readLiveLink(id), null);
  await shareLive(id, false);
  assert.deepEqual(account.sharedCube(id).cards, ['vanquish']);
  assert.doesNotMatch(account.shared.get(id)!.data, /Private|open-fire/);

  store.editCube({ cards: ['vanquish', 'a'] });
  assert.deepEqual(account.sharedCube(id).cards, ['vanquish']);
  await cloud.saveToCloud();
  assert.deepEqual(account.sharedCube(id).cards, ['vanquish', 'a']);
  assert.doesNotMatch(account.shared.get(id)!.data, /Private/);

  await stopSharing(id);
  store.editCube({ cards: ['a'] });
  await cloud.saveToCloud();
  assert.equal(account.shared.size, 0);
});

test('a cube keeps its short link, also after it was not shared for a while', async () => {
  store.newCube('Shared');
  store.editCube({ cards: ['a'] });
  await signIn();
  const { id } = store.openedCube();
  const hash = await shareLive(id, false);
  assert.match(hash, /^#s=[A-Za-z0-9]{8}$/);
  assert.equal(account.codes.get(hash.slice(3)), id);
  assert.equal((await readLiveLink(id))?.hash, hash);

  await stopSharing(id);
  assert.equal(await readLiveLink(id), null);
  assert.equal(await shareLive(id, false), hash);
});

test('a cube can still be shared, with the long link, if there can be no short one', async () => {
  store.newCube('Shared');
  store.editCube({ cards: ['a'] });
  await signIn();
  const { id } = store.openedCube();
  account.claimCode = async () => false; // the code leads to someone else's cube
  assert.equal(await shareLive(id, false), `#shared=ann/${id}`);

  const { warn } = console;
  console.warn = () => {}; // it is expected here
  account.claimCode = () => Promise.reject(new Error('refused'));
  assert.equal((await readLiveLink(id))?.hash, `#shared=ann/${id}`);
  console.warn = warn;
});

test('notes that are shared follow each save too', async () => {
  store.newCube('Shared');
  store.editCube({ cards: ['a'], notes: 'First' });
  await signIn();
  const { id } = store.openedCube();
  await shareLive(id, true);
  store.editCube({ notes: 'Second' });
  await cloud.saveToCloud();
  assert.equal(account.sharedCube(id).notes, 'Second');
  assert.deepEqual(await readLiveLink(id).then((link) => link?.withNotes), true);
});

test('deleting a cube, here or on another device, ends its share link', async () => {
  for (const name of ['One', 'Two']) {
    store.newCube(name);
    store.editCube({ cards: ['a'] });
  }
  await signIn();
  const [one, two] = ['One', 'Two'].map((name) =>
    store.sharedData().cubes.find((cube) => cube.name === name)!,
  );
  await shareLive(one.id, false);
  await shareLive(two.id, false);
  store.deleteCube(); // Two
  await cloud.saveToCloud();
  assert.deepEqual([...account.shared.keys()], [one.id]);

  await new Device(account).edit((cubes) => cubes.filter((cube) => cube.id !== one.id));
  store.newCube('Another');
  await cloud.saveToCloud();
  assert.equal(account.shared.size, 0);
});

test('a share link that cannot be updated does not keep the cubes from being saved, and is updated later', async () => {
  store.newCube('Shared');
  store.editCube({ cards: ['a'] });
  await signIn();
  const { id } = store.openedCube();
  await shareLive(id, false);
  account.refusesShared = true;
  store.editCube({ cards: ['a', 'b'] });
  assert.ok(await cloud.saveToCloud());
  assert.match(saveStatus.get(), /share links may still show/);
  assert.deepEqual(account.sharedCube(id).cards, ['a']);

  assert.equal(cloud.cloudStore.get(), 'linksBehind'); // so that Save can be pressed again
  await signIn(); // reloading the page does not forget it
  assert.equal(cloud.cloudStore.get(), 'linksBehind');

  account.refusesShared = false;
  await cloud.saveToCloud();
  assert.deepEqual(account.sharedCube(id).cards, ['a', 'b']);
  assert.equal(cloud.cloudStore.get(), 'saved');
});

test('signing out waits if others can still see a shared cube that was deleted', async () => {
  store.newCube('Shared');
  store.editCube({ cards: ['a'] });
  await signIn();
  const { id } = store.openedCube();
  await shareLive(id, false);
  account.refusesShared = true;
  store.deleteCube();
  assert.equal(await signOut(), false);
  assert.ok(account.shared.has(id));
  assert.ok(cloud.getPoint()); // still signed in, so that it can be tried again

  account.refusesShared = false;
  await cloud.saveToCloud();
  assert.ok(!account.shared.has(id));
});

test('notes can be taken out of a share link after another device saved the cube', async () => {
  store.newCube('Shared');
  store.editCube({ cards: ['a'], notes: 'Private' });
  await signIn();
  const { id } = store.openedCube();
  await shareLive(id, true);

  const phone = new Device(account);
  await phone.edit((cubes) => cubes.map((cube) => ({ ...cube, cards: ['a', 'b'] })));
  await account.updateShared((copies) => sharedChanges(phone.point, copies));
  assert.ok(await shareNotes(id, false));
  assert.deepEqual(account.sharedCube(id).cards, ['a', 'b']);
  assert.doesNotMatch(account.shared.get(id)!.data, /Private/);

  await account.stopSharing(id); // on the phone
  assert.equal(await shareNotes(id, true), false);
  assert.equal(account.shared.size, 0);
});
