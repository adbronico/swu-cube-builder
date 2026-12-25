import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDeck, countOf, deckOf, ruleOut, withCount } from '../src/logic/cube.ts';
import { freshCube } from '../src/logic/merge.ts';
import { idsWhere } from './helpers.ts';

const [a, b] = idsWhere((c) => c.kind === 'main', 2);
const several = withCount({ ...freshCube('Test', [a, b]), singleton: false }, a, 3);

test('copies count, except in singleton mode, which keeps them for later', () => {
  assert.equal(deckOf(several).length, 4);
  const single = { ...several, singleton: true };
  assert.deepEqual([deckOf(single).length, countOf(single, a), single.copies[a]], [2, 1, 3]);
});

test('taking the last copy away or ruling a card out removes it', () => {
  assert.deepEqual(withCount(several, a, 0).cards, [b]);
  assert.deepEqual([ruleOut(several, a).cards, ruleOut(several, a).copies], [[b], {}]);
  assert.equal(countOf(withCount(several, a, 1000), a), 99);
});

test('importing adds copies up, but not into a singleton cube', () => {
  assert.equal(countOf(addDeck(several, several), a), 6);
  assert.deepEqual(addDeck({ ...freshCube('One', [a]) }, several).copies, {});
});
