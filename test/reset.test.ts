// Going back to the last save without an account.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addCards, ruleOut, withCount } from '../src/logic/cube.ts';
import { fakeStorage } from './helpers.ts';

fakeStorage();
const store = await import('../src/state/store.ts');
const cloud = await import('../src/state/cloud.ts');

const pick = (...ids: string[]) => store.editCube((cube) => addCards(cube, ids));

test('a reset clears every card, count and ruled-out card since the last save, and can be undone', () => {
  store.newCube('Reset');
  store.editCube({ singleton: false });
  pick('kept');
  store.saveLocally();
  assert.equal(cloud.savedCopy(), null);

  pick('one', 'two');
  store.editCube((cube) => withCount(cube, 'kept', 4));
  store.editCube((cube) => ruleOut(cube, 'three'));
  cloud.resetCube();
  const { cards, copies, out } = store.openedCube();
  assert.deepEqual({ cards, copies, out }, { cards: ['kept'], copies: {}, out: {} });

  store.undo();
  assert.deepEqual(store.openedCube().cards, ['kept', 'one', 'two']);
});

test('a reset keeps what another device changed', () => {
  store.newCube('Shared');
  pick('mine');
  const data = store.sharedData();
  const cubes = data.cubes.map((cube) =>
    cube.name === 'Shared' ? addCards(cube, ['theirs']) : cube,
  );
  store.adopt({ ...data, cubes });
  cloud.resetCube();
  assert.deepEqual(store.openedCube().cards, ['theirs']);
});
