import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { fakeStorage, idsWhere } from './helpers.mjs';

fakeStorage();
globalThis.document = { querySelector: () => ({ querySelector: () => ({}) }) }; // for the messages, which are not tested here
const { cards } = await import('../js/cards.js');
const store = await import('../js/store.js');
const { clearFilters, filters, fitsCube, inSlot, limits, matches, setView } = await import('../js/filters.js');

const listed = () => cards.filter((c) => matches(c) && fitsCube(c, limits()));
beforeEach(() => { store.newCube('Test'); clearFilters(); });

test('the list follows the cube\'s alignment', () => {
  store.toggleSide('villainy');
  store.toggleSide('heroism');
  assert.ok(listed().every((c) => c.col !== 'heroism'));
  assert.ok(listed().filter((c) => c.type === 'leader').every((c) => c.col === 'villainy'));
});

test('the list follows the cube\'s aspects, until one it leaves out is asked for', () => {
  store.toggleAspect('vigilance');
  store.toggleAspect('cunning');
  assert.ok(listed().length > 100);
  assert.ok(!listed().some((c) => c.aspects.includes('vigilance') || c.aspects.includes('cunning')));
  filters.picks.aspect.add('vigilance');
  assert.ok(listed().length && listed().every((c) => c.aspects.includes('vigilance')));
});

test('the last aspect and the last alignment cannot be turned off', () => {
  for (const a of ['vigilance', 'command', 'aggression', 'cunning']) store.toggleAspect(a);
  assert.deepEqual(store.primaries(), ['cunning']);
  store.toggleSide(store.sides()[0]);
  assert.equal(store.sides().length, 1);
});

test('rare bases are in the base pool, or in the packs under their own aspect', () => {
  const base = cards.find((c) => c.kind === 'rareBase' && c.row === 'command');
  assert.ok(listed().includes(base));
  assert.ok(inSlot(base, 'rareBase:command') && !inSlot(base, 'base:command') && !inSlot(base, 'main:command:neutral'));
  store.setRareBases(true);
  assert.ok(listed().includes(base) && inSlot(base, 'main:command:neutral'));
  assert.ok(!cards.some((c) => c.kind === 'base' && store.isPackCard(c)));
});

test('a card goes from undecided to in the cube, ruled out and back, and each step can be undone', () => {
  const [id] = idsWhere(() => true, 1), now = () => (store.inCube(id) ? 'in' : store.isOut(id) ? 'out' : '-');
  const seen = [now()];
  for (let i = 0; i < 3; i++) { store.cycleCard(id); seen.push(now()); }
  for (let i = 0; i < 3; i++) { store.undo(); seen.push(now()); }
  assert.deepEqual(seen, ['-', 'in', 'out', '-', 'out', 'in', '-']);
});

test('changing the card type drops a slot that has none of that type', () => {
  filters.slot = 'leader:command:heroism';
  setView('event');
  assert.equal(filters.slot, null);
});

test('search ignores accents and needs every word', () => {
  filters.text = 'imwe force';
  assert.ok(listed().some((c) => c.title === 'Chirrut Îmwe'));
  filters.text = 'imwe zzzz';
  assert.equal(listed().length, 0);
});
