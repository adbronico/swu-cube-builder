import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { MainAspect, Row, Side } from '../src/types.ts';
import { MAIN, SIDE } from '../src/logic/cards.ts';
import { draftFormat, goalsFor, onAspectGoal, rowGoals, shareOf } from '../src/logic/targets.ts';

test('a 4-player cube follows the written guidelines', () => {
  const goals = goalsFor(4);
  assert.deepEqual(goals, { leader: 16, main: 180 });
  assert.deepEqual(rowGoals(goals, 'command', MAIN, ['heroism']), { heroism: 26, villainy: 0, neutral: 14, total: 40 });
  assert.deepEqual(rowGoals(goals, 'none', MAIN, ['heroism']), { heroism: 14, villainy: 0, neutral: 6, total: 20 });
  assert.deepEqual(draftFormat(goals), { packs: 5, size: 9 });
});

test('an 8-player cube is twice the size, and both sides share the aligned cards', () => {
  assert.deepEqual(rowGoals(goalsFor(8), 'command', MAIN, SIDE), { heroism: 26, villainy: 26, neutral: 28, total: 80 });
  assert.deepEqual(draftFormat(goalsFor(8)), { packs: 3, size: 15 });
});

test('with two aspects, each target doubles', () => {
  const two: MainAspect[] = ['command', 'aggression'];
  assert.deepEqual(rowGoals(goalsFor(4), 'command', two, ['heroism']), { heroism: 52, villainy: 0, neutral: 28, total: 80 });
  assert.equal(rowGoals(goalsFor(4), 'vigilance', two, ['heroism'])!.total, 0);
  assert.equal(onAspectGoal(goalsFor(4), two, ['heroism']), 180);
});

test('the aspect targets add up to the main deck for any number of aspects', () => {
  for (const main of [90, 180, 360]) for (const n of [1, 2, 3, 4]) for (const sides of [['villainy'], SIDE] as Side[][]) {
    const goals = { ...goalsFor(4), main }, aspects = MAIN.slice(0, n);
    const total = ([...aspects, 'none'] as Row[]).reduce((sum, row) => sum + rowGoals(goals, row, aspects, sides)!.total, 0);
    assert.equal(total, main, `${main} cards, ${n} aspects`);
  }
});

test('shares add up even when they do not divide evenly', () => {
  assert.deepEqual(MAIN.slice(0, 3).map((a) => shareOf(16, MAIN.slice(0, 3), a)), [5, 6, 5]);
  assert.equal(shareOf(16, ['command'], 'cunning'), 0);
});
