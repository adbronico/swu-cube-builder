// Looking at someone else's cube, which must leave the visitor's own cubes alone.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupsOf, pictureGroups } from '../src/logic/card-groups.ts';
import { cards } from '../src/logic/cards.ts';
import { addCards, deckOf } from '../src/logic/cube.ts';
import { finder } from '../src/logic/filters.ts';
import { freshCube } from '../src/logic/merge.ts';
import { codeFor, fromLiveHash, fromSharedData, liveHash } from '../src/logic/live-links.ts';
import { cubeToHash } from '../src/logic/share.ts';
import type { Cube } from '../src/types.ts';
import { fakeStorage, idsWhere } from './helpers.ts';

fakeStorage();
/** Enough of a browser's address bar. */
const address = { pathname: '/', search: '', hash: '' };
const goTo = (_state: unknown, _title: string, url: string) => {
  address.hash = url.split('#')[1] ?? '';
};
let onHashChange = () => {};
Object.assign(globalThis, {
  location: address,
  history: { pushState: goTo, replaceState: goTo },
  window: {
    addEventListener: (_name: string, listener: () => void) => {
      onHashChange = listener;
    },
  },
});

const store = await import('../src/state/store.ts');
const { dialogStore, openDialog } = await import('../src/state/dialog.ts');
const { toastStore } = await import('../src/state/toast.ts');
const { addSharedCube, followAddress, showBuilder, viewStore } =
  await import('../src/state/view.ts');

/** What the account at the other end answers. */
let answer: () => Promise<{ cube: Cube; missed: number } | null> = async () => null;
followAddress(() => answer());
/** The cube on screen, if there is one. */
function shown() {
  const view = viewStore.get();
  assert.ok(view?.status === 'ready');
  return view;
}
/** Opens an address, as when someone pastes a link or presses Back. */
function open(hash: string): void {
  address.hash = hash;
  onHashChange();
}
const link = cubeToHash(freshCube('Theirs', ['vanquish']));

test('looking at a shared cube changes nothing of your own, and undo stays as it was', () => {
  store.newCube('Mine');
  store.editCube((cube) => addCards(cube, ['vanquish']));
  const before = structuredClone(store.sharedData());
  const stored = localStorage.getItem('swu-cube-builder');

  open(link);
  assert.equal(shown().cube.name, 'Theirs');
  assert.equal(toastStore.get(), null); // no Undo button for a cube that is not on screen
  showBuilder();

  assert.equal(viewStore.get(), null);
  assert.equal(address.hash, '');
  assert.deepEqual(store.sharedData(), before);
  assert.equal(localStorage.getItem('swu-cube-builder'), stored);
  store.undo();
  assert.deepEqual(store.openedCube().cards, []);
});

test('the link stays in the address, so that reloading shows the same cube', () => {
  open(link);
  assert.equal(address.hash, link);
});

test('adding a copy twice gives two separate cubes', () => {
  for (let time = 0; time < 2; time++) {
    open(link);
    addSharedCube(shown());
  }
  const added = store.sharedData().cubes.filter((cube) => cube.name === 'Theirs');
  assert.equal(added.length, 2);
  assert.notEqual(added[0].id, added[1].id);
  assert.equal(store.openedCube().id, added[1].id);
});

test('a damaged link leads to your own cubes, with a message', () => {
  open('#cube=abc');
  assert.equal(viewStore.get(), null);
  assert.equal(address.hash, '');
  assert.match(toastStore.get()!.message, /damaged/);
});

test('a link to an account shows what is there now, or says why it cannot', async () => {
  const live = liveHash('ann', 'one');
  const settled = () => new Promise((resolve) => setImmediate(resolve));
  const theirs = freshCube('Live', ['vanquish']);
  answer = async () => ({ cube: theirs, missed: 0 });
  open(live);
  assert.equal(viewStore.get()?.status, 'loading');
  await settled();
  assert.equal(shown().cube.name, 'Live');

  answer = async () => null;
  open(live);
  await settled();
  assert.equal(viewStore.get()?.status, 'failed');

  // An answer that comes after the visitor went on must not pull them back.
  answer = async () => ({ cube: theirs, missed: 0 });
  open(live);
  showBuilder();
  await settled();
  assert.equal(viewStore.get(), null);
});

test("a cube's short link never changes", async () => {
  // Written out, because people have shared these links. If this fails, change the code back.
  assert.equal(await codeFor({ uid: 'ann', cubeId: 'one' }), 'h41eJOKI');
});

test('a damaged short link leads to your own cubes, and a good one is looked up', async () => {
  for (const bad of ['', 'abc', 'abcdefghi', 'abc/efgh', 'abcdefg%']) {
    open(`#s=${bad}`);
    assert.equal(viewStore.get(), null, bad);
  }
  answer = async () => ({ cube: freshCube('Short', ['vanquish']), missed: 0 });
  open('#s=abcdEF12');
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(shown().cube.name, 'Short');
  assert.equal(shown().hash, '#s=abcdEF12'); // sharing it from here gives the short link again
});

test('a link to an account cannot be made to lead anywhere else', () => {
  assert.deepEqual(fromLiveHash(liveHash('ann', 'a b%')), { uid: 'ann', cubeId: 'a b%' });
  for (const bad of [
    '',
    'ann',
    'ann/',
    '/one',
    'ann/..',
    'ann/%2e%2e',
    'ann/a%2Fb',
    'a.b/one',
    'ann/%',
  ]) {
    assert.equal(fromLiveHash(`#shared=${bad}`), null, bad);
  }
  for (const bad of ['', 'null', '5', '{', '{"cards":5}']) {
    assert.equal(fromSharedData(bad), null, bad);
  }
});

test('opening a link closes the window of a card, but not one that someone may be typing in', () => {
  openDialog({ kind: 'details', card: cards[0] });
  open(link);
  assert.equal(dialogStore.get(), null);
  openDialog({ kind: 'notes' });
  open('');
  assert.equal(dialogStore.get()?.kind, 'notes');
});

test('every card is in one group, and the counts add up to the whole cube', () => {
  const everything = freshCube(
    'All',
    cards.map((card) => card.id),
  );
  const cube: Cube = { ...everything, singleton: false, copies: { vanquish: 3 } };
  for (const splitBy of ['cost', 'aspect'] as const) {
    const groups = groupsOf(cube, splitBy);
    const parts = groups.flatMap((group) => group.parts);
    const total = (list: { count: number }[]) => list.reduce((sum, { count }) => sum + count, 0);
    assert.equal(parts.flatMap((part) => part.lines).length, cards.length);
    assert.equal(total(groups), deckOf(cube).length);
    assert.equal(total(parts), deckOf(cube).length);
  }
});

test('a shared cube starts with its leaders by aspect and name, however the other cards are split', () => {
  const cube = freshCube(
    'All',
    cards.map((card) => card.id),
  );
  const [byCost, byAspect] = (['cost', 'aspect'] as const).map((by) => pictureGroups(cube, by));
  const [leaders] = byCost;
  assert.equal(leaders.name, 'Leaders');
  assert.deepEqual(leaders, byAspect[0]);
  assert.equal(leaders.count, cards.filter((card) => card.type === 'leader').length);
  assert.ok(leaders.parts.some((part) => part.title === 'Command'));
  for (const { title, lines } of leaders.parts) {
    const names = lines.map(({ card }) => card.name);
    assert.ok(!title?.startsWith('Cost'));
    assert.equal(new Set(lines.map(({ card }) => card.row)).size, 1);
    assert.deepEqual(
      names,
      names.toSorted((a, b) => a.localeCompare(b)),
    );
  }
  assert.ok(byCost.slice(1).some(({ parts }) => parts.some((part) => part.title === 'Cost 2')));
});

test('cards of the same cost in a shared cube are together by aspect, in the usual order', () => {
  const cube = freshCube(
    'All',
    cards.map((card) => card.id),
  );
  const order = ['vigilance', 'command', 'aggression', 'cunning', 'multi', 'none'];
  const units = pictureGroups(cube, 'cost').find(({ name }) => name === 'Ground units')!;
  const costTwo = units.parts.find(({ title }) => title === 'Cost 2')!;
  const rows = costTwo.lines.map(({ card }) => order.indexOf(card.row));
  assert.ok(new Set(rows).size > 3);
  assert.deepEqual(
    rows,
    rows.toSorted((a, b) => a - b),
  );
});

test('no heading names a cost that a card does not have', () => {
  const everything = freshCube(
    'All',
    cards.map((card) => card.id),
  );
  const titles = groupsOf(everything).flatMap(({ parts }) => parts.map((part) => part.title));
  assert.ok(titles.every((title) => title === null || /^Cost \d+$/.test(title)));
});

test('a search in a shared cube only finds its own cards', () => {
  const cube = freshCube('Units', [...idsWhere((card) => card.type === 'unit', 5), 'vanquish']);
  const found = groupsOf(cube, 'cost', finder('vanquish')).flatMap(({ parts }) => parts);
  assert.deepEqual(
    found.flatMap((part) => part.lines.map(({ card }) => card.id)),
    ['vanquish'],
  );
});
