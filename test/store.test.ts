// The cubes in this browser, and undo.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { byId } from '../src/logic/cards.ts';
import { addCards, cycleCard, ruleOut, saveChoices } from '../src/logic/cube.ts';
import { fakeStorage } from './helpers.ts';

fakeStorage({ cubes: 'damaged' });
const store = await import('../src/state/store.ts');
const { toastStore } = await import('../src/state/toast.ts');
const KEY = 'swu-cube-builder';
const cubeNames = () => store.sharedData().cubes.map((cube) => cube.name);

test('damaged saved data gives an empty cube instead of a broken page', () => {
  assert.deepEqual(cubeNames(), ['My cube']);
});

test('each change can be undone, one at a time', () => {
  store.newCube('Test');
  store.editCube((cube) => cycleCard(cube, byId.get('vanquish')!)); // in the cube
  store.editCube((cube) => cycleCard(cube, byId.get('vanquish')!)); // ruled out
  assert.deepEqual(store.openedCube().cards, []);
  store.undo();
  assert.deepEqual(store.openedCube().cards, ['vanquish']);
  store.undo();
  assert.deepEqual(store.openedCube().cards, []);
});

test('undo keeps a change that came from another device since', () => {
  store.newCube('Mine');
  store.editCube((cube) => addCards(cube, ['a']));
  const { cubes, removal } = store.sharedData();
  const changedElsewhere = cubes.map((cube) =>
    cube.name === 'Mine' ? addCards(cube, ['theirs']) : cube,
  );
  store.adopt({ cubes: changedElsewhere, removal });
  store.undo();
  assert.deepEqual(store.openedCube().cards, ['theirs']);
});

test('a deleted cube comes back with undo, and the last one is replaced', () => {
  const before = cubeNames();
  before.forEach(() => store.deleteCube());
  assert.deepEqual(cubeNames(), ['My cube']);
  before.forEach(() => store.undo());
  assert.deepEqual(cubeNames().sort(), before.sort());
});

test('the undo button in a message goes away when something else is changed', () => {
  store.newCube('Doomed');
  store.deleteCube();
  assert.equal(toastStore.get()?.message, 'Deleted Doomed');
  store.editCube({ cards: ['a'] });
  assert.equal(toastStore.get(), null);
});

test('a dialog cannot change another cube when its own was deleted elsewhere', () => {
  store.newCube('Gone');
  const { id } = store.openedCube();
  const { cubes, removal } = store.sharedData();
  store.adopt({ cubes: cubes.filter((cube) => cube.id !== id), removal });
  const before = store.sharedData();
  assert.equal(store.editCubeById(id, { notes: 'for the other cube' }), false);
  assert.deepEqual(store.sharedData(), before);
});

test('ending undo does not bring back cubes that another tab took out of the browser', () => {
  localStorage.setItem(KEY, JSON.stringify({ cubes: [] }));
  store.forgetUndo();
  assert.equal(localStorage.getItem(KEY), JSON.stringify({ cubes: [] }));
});

test('when the browser cannot store a change, it says so and keeps the change', () => {
  const { setItem } = localStorage;
  localStorage.setItem = () => {
    throw new Error('Full');
  };
  store.editCube({ cards: ['not stored'] }, 'Added 1 card');
  localStorage.setItem = setItem;
  assert.match(toastStore.get()!.message, /Could not save/);
  store.catchUp();
  assert.deepEqual(store.openedCube().cards, ['not stored']);
});

test('a tab that was asleep does not overwrite what another tab saved', () => {
  store.newCube('Two tabs');
  store.editCube((cube) => addCards(cube, ['a']));
  /** Does what another tab would, without this one hearing of it. */
  const saveElsewhere = (id: string) => {
    const saved = JSON.parse(localStorage.getItem(KEY)!);
    const cubes = store
      .sharedData()
      .cubes.map((cube) => (cube.name === 'Two tabs' ? saveChoices(ruleOut(cube, id)) : cube));
    localStorage.setItem(KEY, JSON.stringify({ ...saved, cubes }));
  };

  saveElsewhere('first');
  store.editCube({ notes: 'from this tab' });
  const { cards, notes, out } = store.openedCube();
  assert.deepEqual(
    { cards, notes, out },
    { cards: ['a'], notes: 'from this tab', out: { first: true } },
  );

  saveElsewhere('second');
  store.toggleAspect('command');
  assert.deepEqual(store.openedCube().out, { first: true, second: true });

  saveElsewhere('third');
  store.undo(); // only takes back the change of this tab
  assert.deepEqual(store.openedCube().out, { first: true, second: true, third: true });
  assert.ok(store.openedCube().aspects.includes('command'));
});

test('another tab brings its sync point along with its cubes', () => {
  store.editCube({ cards: ['a'] }); // stored again
  const saved = JSON.parse(localStorage.getItem(KEY)!);
  localStorage.setItem(KEY, JSON.stringify({ ...saved, sync: { rev: 'newer', base: saved } }));
  store.catchUp();
  assert.equal(store.syncPoint().rev, 'newer');
});
