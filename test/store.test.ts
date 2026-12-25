import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addCards, cycleCard } from '../src/logic/cube.ts';
import { fakeStorage } from './helpers.ts';

fakeStorage();
const store = await import('../src/state/store.ts');
const names = () => store.sharedData().cubes.map((q) => q.name);

test('each change can be undone, one at a time', () => {
  store.newCube('Test');
  const id = 'vanquish', ids = () => store.openedCube().cards.length;
  store.editCube((q) => cycleCard(q, id));
  store.editCube((q) => cycleCard(q, id));
  const seen = [ids()];
  store.undo();
  seen.push(ids());
  store.undo();
  seen.push(ids());
  assert.deepEqual(seen, [0, 1, 0]);
});

test('undo keeps a change that came from another device since', () => {
  store.newCube('Mine');
  store.editCube((q) => addCards(q, ['a']));
  const data = store.sharedData();
  store.adopt({ ...data, cubes: data.cubes.map((q) => (q.name === 'Mine' ? { ...q, cards: [...q.cards, 'theirs'] } : q)) });
  store.undo();
  assert.deepEqual(store.openedCube().cards, ['theirs']);
});

test('a deleted cube comes back with undo, and the last one is replaced', () => {
  const before = names();
  for (const _ of before) store.deleteCube();
  assert.deepEqual(names(), ['My cube']);
  for (const _ of before) store.undo();
  assert.deepEqual(names().sort(), before.sort());
});
