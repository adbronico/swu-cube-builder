import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Cube } from '../src/types.ts';
import { clean, freshCube, merge, starterCube } from '../src/logic/merge.ts';

const data = (...cubes: Cube[]) => clean({ cubes });
const cube = (changes: Partial<Cube> = {}) => ({ ...freshCube('Test', ['a', 'b', 'c']), id: 'one', ...changes });
const base = data(cube());

test('changes from both sides are kept', () => {
  const [q] = merge(base, data(cube({ cards: ['a', 'c', 'mine'], name: 'Renamed' })), data(cube({ cards: ['a', 'b', 'theirs'], rareBases: true }))).cubes;
  assert.deepEqual([...q.cards].sort(), ['a', 'mine', 'theirs']);
  assert.equal(q.name, 'Renamed');
  assert.equal(q.rareBases, true);
});

test('a card added on one side is not also ruled out', () => {
  const [q] = merge(base, data(cube({ cards: ['a', 'b', 'c', 'x'] })), data(cube({ out: { x: true, y: false } }))).cubes;
  assert.deepEqual(q.out, { y: false });
});

test('a deleted cube stays deleted, unless the other side changed it since', () => {
  const two = data(cube(), cube({ id: 'two' }));
  assert.deepEqual(merge(two, base, two).cubes.map((q) => q.id), ['one']);
  assert.deepEqual(merge(two, base, data(cube(), cube({ id: 'two', name: 'Edited' }))).cubes.map((q) => q.id), ['one', 'two']);
});

test('the empty cube of a new device is dropped, and there is always a cube', () => {
  assert.deepEqual(merge(data(), data(starterCube()), base).cubes.map((q) => q.id), ['one']);
  assert.equal(merge(base, base, data()).cubes.length, 1);
});

test('merging twice changes nothing more', () => {
  const mine = data(cube({ name: 'Mine' })), once = merge(base, mine, base);
  assert.deepEqual(merge(base, once, once), once);
});

test('cubes saved before a setting existed get its standard value, and nonsense is dropped', () => {
  const [q] = clean({ cubes: [{ id: 'old', name: 'Old', cards: ['a', 'a', 5], goals: { main: 90 } }, null, { id: 3 }] }).cubes;
  assert.deepEqual(q, { id: 'old', name: 'Old', description: '', notes: '', cards: ['a'], singleton: true, copies: {}, goals: { leader: 16, main: 90 }, aspects: ['vigilance', 'command', 'aggression', 'cunning'], rareBases: false, uncapLeaders: false, themes: {}, out: {} });
  for (const bad of [null, undefined, 5, [], { cubes: 'x' }]) assert.deepEqual(clean(bad), { cubes: [], removal: {} });
});

test('copies changed on both sides are kept, but not for cards that were removed', () => {
  const [q] = merge(base, data(cube({ singleton: false, copies: { a: 3 } })), data(cube({ cards: ['a', 'c'], copies: { c: 2 } }))).cubes;
  assert.deepEqual([q.singleton, q.copies], [false, { a: 3, c: 2 }]);
  assert.deepEqual(clean({ cubes: [cube({ copies: { a: 1, b: 500, c: 2.5, nope: 4 } })] }).cubes[0].copies, { b: 99 });
});
