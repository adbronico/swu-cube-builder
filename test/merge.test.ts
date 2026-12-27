// Checking saved cubes, and merging two copies of them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_COPIES, clean, freshCube, merge, starterCube } from '../src/logic/merge.ts';
import type { Cube, CubeData } from '../src/types.ts';

const cubeWith = (changes: Partial<Cube> = {}): Cube => ({
  ...freshCube('Test', ['a', 'b', 'c']),
  id: 'one',
  ...changes,
});
const dataOf = (...cubes: Cube[]) => clean({ cubes });
const idsIn = (data: CubeData) => data.cubes.map((cube) => cube.id);
/** What both sides started from. */
const base = dataOf(cubeWith());

test('changes from both sides are kept', () => {
  const mine = cubeWith({ cards: ['a', 'c', 'mine'], name: 'Renamed' });
  const theirs = cubeWith({ cards: ['a', 'b', 'theirs'], rareBases: true });
  const [merged] = merge(base, dataOf(mine), dataOf(theirs)).cubes;
  assert.deepEqual([...merged.cards].sort(), ['a', 'mine', 'theirs']);
  assert.equal(merged.name, 'Renamed');
  assert.equal(merged.rareBases, true);
});

test('copies changed on both sides are kept, but not for cards that were removed', () => {
  const mine = cubeWith({ singleton: false, copies: { a: 3, b: 2 } });
  const theirs = cubeWith({ cards: ['a', 'c'], copies: { c: 2 } });
  const [merged] = merge(base, dataOf(mine), dataOf(theirs)).cubes;
  assert.equal(merged.singleton, false);
  assert.deepEqual(merged.copies, { a: 3, c: 2 });
});

test('a card added on one side is not also ruled out', () => {
  const mine = cubeWith({ cards: ['a', 'b', 'c', 'added'] });
  const theirs = cubeWith({ out: { added: true, other: false } });
  const [merged] = merge(base, dataOf(mine), dataOf(theirs)).cubes;
  assert.deepEqual(merged.out, { other: false });
});

test('a deleted cube stays deleted, unless the other side changed it since', () => {
  const both = dataOf(cubeWith(), cubeWith({ id: 'two' }));
  const changed = dataOf(cubeWith(), cubeWith({ id: 'two', name: 'Edited' }));
  assert.deepEqual(idsIn(merge(both, base, both)), ['one']);
  assert.deepEqual(idsIn(merge(both, base, changed)), ['one', 'two']);
});

test('the empty cube of a new device is dropped, and there is always a cube', () => {
  assert.deepEqual(idsIn(merge(dataOf(), dataOf(starterCube()), base)), ['one']);
  const { draft: _draft, ...olderStarter } = starterCube();
  assert.deepEqual(idsIn(merge(dataOf(), clean({ cubes: [olderStarter] }), base)), ['one']);
  assert.equal(merge(base, base, dataOf()).cubes.length, 1);
});

test('without a base, both versions of a changed cube are kept', () => {
  const mine = cubeWith({ name: 'Mine', notes: 'new notes', cards: ['a'] });
  const [theirs, own] = merge(dataOf(), dataOf(mine), base).cubes;
  assert.deepEqual(theirs, base.cubes[0]);
  assert.deepEqual([own.name, own.notes, own.cards], ['Mine (this browser)', 'new notes', ['a']]);
  assert.notEqual(own.id, theirs.id);
  assert.equal(merge(dataOf(), base, base).cubes.length, 1);
});

test('merging twice changes nothing more', () => {
  const once = merge(base, dataOf(cubeWith({ name: 'Mine' })), base);
  assert.deepEqual(merge(base, once, once), once);
});

test('cubes saved before a setting existed get its standard value, and nonsense is dropped', () => {
  const old = { id: 'old', name: 'Old', cards: ['a', 'a', 5], goals: { main: 90 } };
  const { cubes } = clean({ cubes: [old, null, { id: 3 }] });
  const standard = freshCube('Old', ['a']);
  const draft = { packs: 5, size: 9, leadersInTotal: false };
  assert.deepEqual(cubes, [
    { ...standard, id: 'old', goals: { ...standard.goals, main: 90 }, draft },
  ]);
  const nonsenseDraft = { packs: 0, size: 'x' } as unknown as Cube['draft'];
  assert.deepEqual(dataOf(cubeWith({ draft: nonsenseDraft })).cubes[0].draft, draft);

  const copies = { a: 1, b: 5000, c: 2.5, unknown: 4 };
  assert.deepEqual(dataOf(cubeWith({ copies })).cubes[0].copies, { b: MAX_COPIES });

  for (const nonsense of [null, undefined, 5, [], { cubes: 'x' }]) {
    assert.deepEqual(clean(nonsense), { cubes: [], removal: {} });
  }
});
