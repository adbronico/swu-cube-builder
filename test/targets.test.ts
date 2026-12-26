import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAIN, SIDE } from '../src/logic/cards.ts';
import {
  STANDARD_DRAFT,
  draftBeforeChoice,
  draftChoices,
  goalsFor,
  onAspectGoal,
  rowGoals,
  shareOf,
  standardPlayers,
  withLeadersCounted,
} from '../src/logic/targets.ts';
import type { MainAspect, Row, Side } from '../src/types.ts';

const small = goalsFor(4, STANDARD_DRAFT);
const large = goalsFor(8, STANDARD_DRAFT);

test('the targets follow the written guidelines', () => {
  assert.deepEqual(small, { leader: 16, main: 180 });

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

test('every ready-made draft fills its packs exactly, with three leaders each if they count', () => {
  for (const draft of [...draftChoices(false), ...draftChoices(true)]) {
    const goals = goalsFor(4, draft);
    const leaders = draft.leadersInTotal ? goals.leader : 0;
    assert.equal(goals.main, 180);
    assert.equal(goals.main - leaders, 4 * draft.packs * draft.size);
    assert.equal(standardPlayers(goals, draft), 4);
  }
});

test('counting leaders in the total makes ready-made packs into packs of 14, and leaves other packs alone', () => {
  const counted = withLeadersCounted(STANDARD_DRAFT, true);
  assert.equal(counted.size, 14);
  assert.deepEqual(withLeadersCounted(counted, false), STANDARD_DRAFT);
  assert.deepEqual(withLeadersCounted(draftBeforeChoice(small), true), counted);
  assert.equal(withLeadersCounted({ ...STANDARD_DRAFT, size: 11 }, true).size, 11);
});

test('cubes from before packs could be chosen keep the ones they had', () => {
  assert.deepEqual(draftBeforeChoice(small), { packs: 5, size: 9, leadersInTotal: false });
  assert.deepEqual(draftBeforeChoice(large), { packs: 3, size: 15, leadersInTotal: false });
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
