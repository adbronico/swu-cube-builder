// The changes a person can make to a cube.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { byId } from '../src/logic/cards.ts';
import {
  addDeck,
  countOf,
  cycleCard,
  deckGoals,
  deckOf,
  isOut,
  ruleOut,
  toggleAspect,
  toggleSide,
  withCount,
  withDraft,
  withUncappedLeaders,
} from '../src/logic/cube.ts';
import { freshCube } from '../src/logic/merge.ts';
import { STANDARD_DRAFT, goalsFor, withLeadersCounted } from '../src/logic/targets.ts';
import type { Cube } from '../src/types.ts';
import { idsWhere } from './helpers.ts';

const [first, second] = idsWhere((card) => card.kind === 'main', 2);
const twoCards: Cube = { ...freshCube('Test', [first, second]), singleton: false };
/** Three of the first card, and one of the second. */
const several = withCount(twoCards, first, 3);

test('copies count, except in singleton mode, which keeps them for later', () => {
  assert.equal(deckOf(several).length, 4);
  const singleton = { ...several, singleton: true };
  assert.equal(deckOf(singleton).length, 2);
  assert.equal(countOf(singleton, first), 1);
  assert.equal(singleton.copies[first], 3);
});

test('taking the last copy away or ruling a card out removes it', () => {
  assert.deepEqual(withCount(several, first, 0).cards, [second]);
  const ruledOut = ruleOut(several, first);
  assert.deepEqual(ruledOut.cards, [second]);
  assert.deepEqual(ruledOut.copies, {});
});

test('importing adds copies up, but not into a singleton cube', () => {
  assert.equal(countOf(addDeck(several, several), first), 6);
  assert.deepEqual(addDeck(freshCube('Singleton', [first]), several).copies, {});
});

test('a card goes from undecided to in the cube, ruled out and back', () => {
  const undecided = freshCube('Test');
  const inCube = cycleCard(undecided, byId.get(first)!);
  const ruledOut = cycleCard(inCube, byId.get(first)!);
  assert.deepEqual(inCube.cards, [first]);
  assert.ok(!ruledOut.cards.length && isOut(ruledOut, first));
  assert.deepEqual(cycleCard(ruledOut, byId.get(first)!), undecided);
});

test('the last aspect and the last alignment cannot be turned off', () => {
  const heroic: Cube = { ...freshCube('Test'), alignment: 'heroism', aspects: ['cunning'] };
  assert.equal(toggleAspect(heroic, 'cunning'), null);
  assert.equal(toggleSide(heroic, 'heroism'), null);
  assert.equal(toggleSide(heroic, 'villainy')?.alignment, 'both');
});

test('other packs change standard targets, but not the ones a person entered', () => {
  const cube = freshCube('Test');
  const bigger = withDraft(cube, { ...STANDARD_DRAFT, packs: 4 });
  assert.deepEqual(bigger.goals, goalsFor(4, bigger.draft));
  const own = { ...cube, goals: { leader: 20, main: 400 } };
  assert.deepEqual(withDraft(own, bigger.draft).goals, own.goals);
});

test('leaders in the total leave fewer main deck cards, until leaders have no cap', () => {
  const cube = freshCube('Test');
  const counted = withDraft(cube, withLeadersCounted(cube.draft, true));
  assert.equal(counted.goals.main, cube.goals.main);
  assert.equal(deckGoals(counted).main, cube.goals.main - counted.goals.leader);
  const uncapped = withUncappedLeaders(counted, true);
  assert.deepEqual(uncapped, { ...cube, uncapLeaders: true });
});
