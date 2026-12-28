// The basics at the top of a shared cube's page.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cards } from '../src/logic/cards.ts';
import { deckOf } from '../src/logic/cube.ts';
import { freshCube } from '../src/logic/merge.ts';
import { breakdownOf, draftRules, modificationsOf } from '../src/logic/overview.ts';
import { cubeFromHash, cubeToHash } from '../src/logic/share.ts';
import type { Cube } from '../src/types.ts';
import { idsWhere } from './helpers.ts';

const leaders = idsWhere((card) => card.type === 'leader', 6);
const units = idsWhere((card) => card.type === 'unit', 60);
const small: Cube = {
  ...freshCube('Small', [...leaders, ...units]),
  draft: { packs: 2, size: 15, leadersInTotal: false },
};

test('the table counts every copy of every card once', () => {
  const everything = freshCube(
    'All',
    cards.map((card) => card.id),
  );
  const cube: Cube = { ...everything, singleton: false, copies: { vanquish: 3 } };
  const { rows } = breakdownOf(cube);
  const all = rows.at(-1)!;
  const sum = (list: number[]) => list.reduce((total, count) => total + count, 0);
  assert.equal(all.total, deckOf(cube).length);
  assert.equal(sum(rows.slice(0, -1).map(({ total }) => total)), all.total);
  assert.ok(rows.every(({ counts, total }) => sum(counts) === total));
});

test('the table leaves out card types and aspects that the cube does not have', () => {
  const vanquish = breakdownOf(freshCube('One', ['vanquish']));
  assert.deepEqual(
    vanquish.rows.map(({ name }) => name),
    ['Events', 'Total'],
  );
  assert.equal(vanquish.columns.length, 1);
});

test('the drafting rules tell the packs and the players, and a number only if there are enough cards', () => {
  const text = draftRules(small).join(' ');
  assert.match(text, /2 packs of 15 cards/);
  assert.match(text, /Enough cards for 2 players/);
  assert.doesNotMatch(draftRules({ ...small, cards: units }).join(' '), /Enough/);
});

test('whoever opens a share link sees the same rules and packaged cards', () => {
  const packages = { [leaders[0]]: { vanquish: 1 } };
  const cube: Cube = { ...small, modifications: { packagedCards: true, packages } };
  const opened = cubeFromHash(cubeToHash(cube))!.cube;
  assert.match(modificationsOf(opened).join(' '), /1 leader comes .* 1 in all/);
  assert.deepEqual(modificationsOf(opened), modificationsOf(cube));
  assert.deepEqual(draftRules(opened), draftRules(cube));
  assert.deepEqual(modificationsOf(small), []);
});
