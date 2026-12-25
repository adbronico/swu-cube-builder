import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cardSets } from '../data/index.ts';
import { followCube, makeList } from '../src/logic/card-list.ts';
import { cards, inYearRows } from '../src/logic/cards.ts';
import { addCards, cycleCard, isOut, isPackCard, ruleOut, saveChoices, toggleAspect, toggleSide } from '../src/logic/cube.ts';
import { NO_FILTERS, inSlot, togglePick, withView, type Filters } from '../src/logic/filters.ts';
import { freshCube } from '../src/logic/merge.ts';
import type { Cube } from '../src/types.ts';

const ALL: Filters = { ...NO_FILTERS, view: 'all' };
const cube: Cube = { ...freshCube('Test'), alignment: 'heroism' };
const of = (q: Cube) => ({ cube: q, removal: {} });
const listed = (q: Cube, filters = ALL) => makeList(filters, of(q)).shown;

test('the list follows the cube\'s alignment', () => {
  const villains = listed({ ...cube, alignment: 'villainy' });
  assert.ok(villains.length > 100 && villains.every((c) => c.col !== 'heroism'));
  assert.ok(villains.filter((c) => c.type === 'leader').every((c) => c.col === 'villainy'));
});

test('the list follows the cube\'s aspects, until one it leaves out is asked for', () => {
  const two: Cube = { ...cube, aspects: ['command', 'aggression'] };
  assert.equal(listed(two).length, 962);
  assert.ok(!listed(two).some((c) => c.aspects.includes('vigilance') || c.aspects.includes('cunning')));
  const asked = listed(two, togglePick(ALL, 'aspect', 'vigilance'));
  assert.ok(asked.length && asked.every((c) => c.aspects.includes('vigilance')));
});

test('the last aspect and the last alignment cannot be turned off', () => {
  assert.equal(toggleAspect({ ...cube, aspects: ['cunning'] }, 'cunning'), null);
  assert.equal(toggleSide(cube, 'heroism'), null);
  assert.equal(toggleSide(cube, 'villainy')?.alignment, 'both');
});

test('rare bases are in the base pool, or in the packs under their own aspect', () => {
  const base = cards.find((c) => c.kind === 'rareBase' && c.row === 'command')!, drafted = { ...cube, rareBases: true };
  assert.ok(listed(cube).includes(base) && listed(drafted).includes(base));
  assert.ok(inSlot(base, 'rareBase:command', of(cube)) && !inSlot(base, 'base:command', of(cube)));
  assert.ok(!inSlot(base, 'main:command:neutral', of(cube)) && inSlot(base, 'main:command:neutral', of(drafted)));
  assert.ok(!cards.some((c) => c.kind === 'base' && isPackCard(drafted, c)));
});

test('a card goes from undecided to in the cube, ruled out and back', () => {
  const [{ id }] = cards, stateOf = (q: Cube) => (q.cards.includes(id) ? 'in' : isOut(q, id) ? 'out' : '-');
  const one = cycleCard(cube, id), two = cycleCard(one, id), three = cycleCard(two, id);
  assert.deepEqual([cube, one, two, three].map(stateOf), ['-', 'in', 'out', '-']);
});

test('picking a card moves nothing in the list, even when it no longer matches', () => {
  const undecided = makeList(togglePick(ALL, 'show', 'maybe'), of(cube)), picked = addCards(cube, [undecided.shown[0].id]);
  assert.equal(followCube(undecided, of(picked), 15).shown, undecided.shown);
});

test('hiding ruled-out cards keeps your place', () => {
  const list = { ...makeList(ALL, of(cube)), at: 45 }, [gone, next] = list.shown.slice(45);
  const after = followCube(list, of(saveChoices(ruleOut(cube, gone.id))), 15);
  assert.ok(!after.shown.includes(gone));
  assert.equal(after.shown[after.at], next);
});

test('a new alignment replaces a filter that was overriding the old one', () => {
  const list = makeList(togglePick(ALL, 'aspect', 'villainy'), of(cube));
  const after = followCube(list, of({ ...cube, alignment: 'villainy' }), 15);
  assert.equal(after.filters.picks.aspect.size, 0);
  assert.ok(after.shown.every((c) => c.col !== 'heroism'));
});

test('changing the card type drops a slot that has none of that type', () => {
  assert.equal(withView({ ...ALL, slot: 'leader:command:heroism' }, 'event', of(cube)).slot, null);
});

test('search ignores accents and needs every word', () => {
  assert.ok(listed(cube, { ...ALL, text: 'imwe force' }).some((c) => c.title === 'Chirrut Îmwe'));
  assert.equal(listed(cube, { ...ALL, text: 'imwe zzzz' }).length, 0);
});

test('sets are in one row per year, with Twin Suns always last', () => {
  const set = (code: string, released: string) => ({ code, name: code, released, cards: [] });
  const rows = (list: Parameters<typeof inYearRows>[0]) => inYearRows(list).map((row) => row.map((s) => s.code).join(' '));
  assert.deepEqual(rows([...cardSets.filter((s) => s.released && s.released < '2027'), set('SKY', '2027-02-05'), set('TS27', '2027-05-07')]), ['SOR SHD TWI', 'JTL LOF IBH SEC', 'LAW ASH HMW IC27', 'SKY', 'TS26 TS27']);
});
