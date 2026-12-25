import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAIN, SIDE } from '../src/logic/cards.ts';
import { draftFormat, goalsFor, onAspectGoal, rowGoals, shareOf } from '../src/logic/targets.ts';
import type { MainAspect, Row, Side } from '../src/types.ts';

const small = goalsFor(4);
const large = goalsFor(8);

test('the targets follow the written guidelines', () => {
  assert.deepEqual(small, { leader: 16, main: 180 });
  assert.deepEqual(draftFormat(small), { packs: 5, size: 9 });
  assert.deepEqual(draftFormat(large), { packs: 3, size: 15 });

  const oneSide = rowGoals(small, 'command', MAIN, ['heroism']);
  assert.deepEqual(oneSide, { heroism: 26, villainy: 0, neutral: 14, total: 40 });
  const bothSides = rowGoals(large, 'command', MAIN, SIDE);
  assert.deepEqual(bothSides, { heroism: 26, villainy: 26, neutral: 28, total: 80 });

  // With half of the aspects, each target doubles.
  const twoAspects: MainAspect[] = ['command', 'aggression'];
  const doubled = rowGoals(small, 'command', twoAspects, ['heroism']);
  assert.deepEqual(doubled, { heroism: 52, villainy: 0, neutral: 28, total: 80 });
  assert.equal(onAspectGoal(small, twoAspects, ['heroism']), 180);
});

test('the targets add up, also when they do not divide evenly', () => {
  for (const main of [1, 90, 133, 180, 271, 360]) {
    for (const aspectCount of [1, 2, 3, 4]) {
      for (const sides of [['villainy'], SIDE] as Side[][]) {
        const aspects = MAIN.slice(0, aspectCount);
        const rows: Row[] = [...aspects, 'none'];
        const totals = rows.map((row) => rowGoals({ ...small, main }, row, aspects, sides)!.total);
        const sum = totals.reduce((total, part) => total + part, 0);
        assert.equal(sum, main, `${main} cards, ${aspectCount} aspects`);
      }
    }
  }

  const three = MAIN.slice(0, 3);
  assert.deepEqual(
    three.map((aspect) => shareOf(16, three, aspect)),
    [5, 6, 5],
  );
});
