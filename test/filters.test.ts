// Which cards the list shows, and that it keeps your place.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { followCube, makeList } from '../src/logic/card-list.ts';
import { cards } from '../src/logic/cards.ts';
import { addCards, isPackCard, ruleOut, saveChoices } from '../src/logic/cube.ts';
import { NO_FILTERS, inSlot, togglePick, type Filters } from '../src/logic/filters.ts';
import { freshCube } from '../src/logic/merge.ts';
import type { Cube } from '../src/types.ts';

const PAGE_SIZE = 15;
const ALL: Filters = { ...NO_FILTERS, view: 'all' };
const heroic: Cube = { ...freshCube('Test'), alignment: 'heroism' };
const sourceOf = (cube: Cube) => ({ cube, removal: {} });
const listOf = (cube: Cube, filters = ALL) => makeList(filters, sourceOf(cube));

test("the list follows the cube's alignment and aspects, until something else is asked for", () => {
  const villains = listOf({ ...heroic, alignment: 'villainy' }).shown;
  assert.ok(villains.length > 100 && villains.every((card) => card.col !== 'heroism'));

  const twoAspects: Cube = { ...heroic, aspects: ['command', 'aggression'] };
  const isVigilance = (card: (typeof cards)[number]) => card.aspects.includes('vigilance');
  const limited = listOf(twoAspects).shown;
  assert.ok(limited.length > 100 && !limited.some(isVigilance));
  const askedFor = listOf(twoAspects, togglePick(ALL, 'aspect', 'vigilance')).shown;
  assert.ok(askedFor.length > 0 && askedFor.every(isVigilance));
});

test('cards must have every aspect picked, until that is turned off', () => {
  const both = togglePick(togglePick(ALL, 'aspect', 'command'), 'aspect', 'heroism');
  const hasBoth = (card: (typeof cards)[number]) =>
    card.aspects.includes('command') && card.aspects.includes('heroism');
  const strict = listOf(heroic, both).shown;
  assert.ok(strict.length > 0 && strict.every(hasBoth));
  const loose = listOf(heroic, togglePick(both, 'mode', 'all')).shown;
  assert.ok(loose.length > strict.length);
});

test('a new alignment replaces a filter that was overriding the old one', () => {
  const list = listOf(heroic, togglePick(ALL, 'aspect', 'villainy'));
  const after = followCube(list, sourceOf({ ...heroic, alignment: 'villainy' }), PAGE_SIZE);
  assert.equal(after.filters.picks.aspect.size, 0);
  assert.ok(after.shown.every((card) => card.col !== 'heroism'));
});

test('rare bases are in the base pool, or in the packs under their own aspect', () => {
  const rareBase = cards.find((card) => card.kind === 'rareBase' && card.row === 'command')!;
  const drafted = { ...heroic, rareBases: true };
  assert.ok(inSlot(rareBase, 'rareBase:command', sourceOf(heroic)));
  assert.ok(!inSlot(rareBase, 'main:command:neutral', sourceOf(heroic)));
  assert.ok(inSlot(rareBase, 'main:command:neutral', sourceOf(drafted)));
  assert.ok(!cards.some((card) => card.kind === 'base' && isPackCard(drafted, card)));
});

test('picking a card moves nothing in the list, even when it no longer matches', () => {
  const undecided = listOf(heroic, togglePick(ALL, 'show', 'maybe'));
  const picked = addCards(heroic, [undecided.shown[0].id]);
  assert.equal(followCube(undecided, sourceOf(picked), PAGE_SIZE).shown, undecided.shown);
});

test('hiding ruled-out cards keeps your place', () => {
  const list = { ...listOf(heroic), at: 45 };
  const [hidden, next] = list.shown.slice(45);
  const saved = saveChoices(ruleOut(heroic, hidden.id));
  const after = followCube(list, sourceOf(saved), PAGE_SIZE);
  assert.ok(!after.shown.includes(hidden));
  assert.equal(after.shown[after.at], next);
});

test('search ignores accents and needs every word', () => {
  const titlesFor = (text: string) =>
    listOf(heroic, { ...ALL, text }).shown.map((card) => card.title);
  assert.ok(titlesFor('imwe force').includes('Chirrut Îmwe'));
  assert.deepEqual(titlesFor('imwe zzzz'), []);
});
