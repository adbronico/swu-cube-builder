// Syncing with an account, with a stand-in for the database that several devices share.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { changesTo, newPoint, receive, saved, type CloudChange, type CloudDoc } from '../src/logic/cloud.ts';
import { freshCube, starterCube } from '../src/logic/merge.ts';
import type { CloudDrive } from '../src/state/cloud.ts';
import { fakeStorage } from './helpers.ts';

fakeStorage();
const store = await import('../src/state/store.ts');
const cloud = await import('../src/state/cloud.ts');

/** Works as conf/firestore.rules and the real one do: saves all or nothing, and only with the next number. */
class FakeAccount implements CloudDrive {
  docs = new Map<string, CloudDoc>();
  clock = 0;
  writes: CloudChange[][] = [];
  beforeWrite: (() => void) | null = null;
  read = async (since: number) => [...this.docs.values()].filter((d) => d.id === '' || d.updated > since);
  write = async (changes: CloudChange[]) => {
    this.beforeWrite?.();
    this.beforeWrite = null;
    if (changes.some(({ id, rev }) => (this.docs.get(id)?.rev ?? 0) !== rev - 1)) return false;
    this.clock++;
    this.writes.push(changes);
    for (const change of changes) this.docs.set(change.id, { ...change, updated: this.clock });
    return true;
  };
  names = () => [...this.docs.values()].filter((d) => d.id && !d.deleted).map((d) => JSON.parse(d.data).name).sort();
}

/** Another device, with its own cubes and its own idea of what the account holds. */
class Device {
  point = newPoint('ann', 'ann@example.com');
  account: FakeAccount;
  constructor(from: FakeAccount) { this.account = from; }
  async edit(change: (cubes: ReturnType<typeof freshCube>[]) => ReturnType<typeof freshCube>[]) {
    this.point = receive(this.point, await this.account.read(this.point.since));
    const next = { ...this.point.base, cubes: change(this.point.base.cubes) }, changes = changesTo(this.point, next);
    assert.ok(await this.account.write(changes));
    this.point = saved(this.point, changes, next);
  }
}

const names = () => store.sharedData().cubes.map((q) => q.name).sort();
let account: FakeAccount;
const signIn = (uid = 'ann') => { cloud.setPoint(newPoint(uid, `${uid}@example.com`)); return cloud.startCloud(account, true); };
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
  assert.deepEqual(account.names(), names());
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

test('only the cube that changed is saved', async () => {
  store.newCube('One');
  store.newCube('Two');
  await signIn();
  store.editCube({ notes: '# Draft' });
  await cloud.saveToCloud();
  assert.deepEqual(account.writes.at(-1)!.map((c) => JSON.parse(c.data).name), ['Two']);
  await cloud.saveToCloud();
  assert.equal(account.writes.length, 2);
});

test('nothing is saved until asked, but changes from other devices still arrive', async () => {
  store.newCube('Mine');
  await signIn();
  cloud.watchForEdits();
  store.editCube({ cards: ['a'] });
  assert.equal(cloud.cloudStore.get(), 'unsaved');
  store.undo();
  assert.equal(cloud.cloudStore.get(), 'saved');
  store.editCube({ cards: ['a'] });
  await new Device(account).edit((cubes) => [...cubes, freshCube('From the phone', ['b'])]);
  const writes = account.writes.length;
  await cloud.checkCloud();
  assert.deepEqual(names(), ['From the phone', 'Mine']);
  assert.equal(account.writes.length, writes);
  assert.equal(cloud.cloudStore.get(), 'unsaved');
  assert.ok(await cloud.saveToCloud());
  assert.equal(cloud.cloudStore.get(), 'saved');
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
  const mine = store.sharedData().cubes.findIndex((q) => q.name === 'Renamed'), other = store.sharedData().cubes.findIndex((q) => q.name === 'Other');
  store.openCube(other);
  store.editCube({ notes: 'keep' });
  store.openCube(mine);
  cloud.resetCube();
  const { name, cards, out } = store.openedCube();
  assert.deepEqual([name, cards, out], ['Mine', ['a'], { b: true }]);
  assert.equal(store.sharedData().cubes[other].notes, 'keep');
  store.undo();
  assert.equal(store.openedCube().name, 'Renamed');
  store.newCube('Never saved');
  assert.equal(cloud.savedCopy(), null);
});

test('changes from two devices to one cube are combined, even if the other saves in the middle', async () => {
  store.newCube('Shared');
  store.editCube({ cards: ['a', 'b'] });
  await signIn();
  const phone = new Device(account);
  await phone.edit((cubes) => cubes);
  store.editCube((q) => ({ ...q, cards: [...q.cards, 'mine'] }));
  account.beforeWrite = () => {
    const [doc] = [...account.docs.values()], data = JSON.parse(doc.data);
    account.docs.set(doc.id, { ...doc, rev: doc.rev + 1, updated: ++account.clock, data: JSON.stringify({ ...data, cards: ['b', 'theirs'] }) });
  };
  assert.ok(await cloud.saveToCloud());
  assert.deepEqual([...store.openedCube().cards].sort(), ['b', 'mine', 'theirs']);
  assert.deepEqual(JSON.parse([...account.docs.values()][0].data).cards.sort(), ['b', 'mine', 'theirs']);
});

test('a deleted cube goes from the other devices, and undo brings it back everywhere', async () => {
  store.newCube('Keep');
  store.newCube('Drop');
  await signIn();
  const phone = new Device(account);
  store.deleteCube();
  await cloud.saveToCloud();
  await phone.edit((cubes) => cubes);
  assert.deepEqual(phone.point.base.cubes.map((q) => q.name), ['Keep']);
  store.undo();
  await cloud.saveToCloud();
  await phone.edit((cubes) => cubes);
  assert.deepEqual(phone.point.base.cubes.map((q) => q.name).sort(), ['Drop', 'Keep']);
  await phone.edit((cubes) => cubes.filter((q) => q.name !== 'Drop'));
  await cloud.saveToCloud();
  assert.deepEqual(names(), ['Keep']);
});

test('changes made while the account cannot be reached are saved later', async () => {
  store.newCube('Offline');
  const { read } = account;
  account.read = () => Promise.reject(new Error('offline'));
  const { warn } = console;
  console.warn = () => {};
  assert.equal(await signIn(), false);
  console.warn = warn;
  assert.ok(names().includes('Offline'));
  account.read = read;
  assert.ok(await cloud.saveToCloud());
  assert.deepEqual(account.names(), ['Offline']);
});

test('nothing is taken from or saved to an account after signing out in the middle', async () => {
  await new Device(account).edit(() => [freshCube('Private', ['a'])]);
  const { read } = account;
  account.read = async (since) => { const docs = await read(since); cloud.stopCloud(); cloud.forgetPoint(); return docs; };
  assert.equal(await signIn(), false);
  assert.ok(!names().includes('Private'));
});

test('damaged documents do not break anything', () => {
  const doc = (id: string, data: string): CloudDoc => ({ id, rev: 1, updated: 1, deleted: false, data });
  const { base } = receive(newPoint('ann', ''), [doc('a', '{'), doc('b', 'null'), doc('c', '{"cards":5}'), doc('', '[]'), doc('d', JSON.stringify({ ...freshCube('Good'), id: 'other' }))]);
  assert.deepEqual(base.cubes.map((q) => [q.id, q.name]), [['d', 'Good']]);
  assert.deepEqual(changesTo(newPoint('ann', ''), { cubes: [starterCube()], removal: {} }), []);
});

test('a cube saved before a setting existed does not count as changed after an update', async () => {
  store.newCube('Older');
  await signIn();
  const point = cloud.getPoint()!, strip = (q: object) => ({ ...q, singleton: undefined, copies: undefined });
  localStorage.setItem(cloud.POINT_KEY, JSON.stringify({ ...point, base: { ...point.base, cubes: point.base.cubes.map(strip) } }));
  assert.deepEqual(changesTo(cloud.getPoint()!, store.sharedData()), []);
});
