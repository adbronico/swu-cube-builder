import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cards } from '../src/logic/cards.ts';
import { freshCube } from '../src/logic/merge.ts';
import { cubeFromHash, cubeToHash } from '../src/logic/share.ts';
import type { Cube } from '../src/types.ts';
import { idsWhere } from './helpers.ts';

const link = (data: unknown) => `#cube=${Buffer.from(JSON.stringify(data)).toString('base64url')}`;

test('a link carries the whole cube', () => {
  const cube: Cube = { ...freshCube('Fête & <b>fun</b>', idsWhere((c) => c.row === 'cunning', 200)), description: 'Zażółć & <i>', aspects: ['cunning'], alignment: 'both', rareBases: true, uncapLeaders: true, themes: { 'aggression|cunning|heroism': 'pilot' } };
  const { cube: got, missed } = cubeFromHash(cubeToHash(cube))!;
  assert.equal(missed, 0);
  assert.deepEqual({ ...got, id: 0, cards: got.cards.sort() }, { ...cube, id: 0, cards: [...cube.cards].sort() });
  assert.notEqual(got.id, cube.id);
  assert.equal(cubeFromHash(cubeToHash({ ...cube, notes: 'Mine' }))!.cube.notes, '');
});

test('every card survives, and the longest possible link still fits in a chat message', () => {
  const hash = cubeToHash(freshCube('All', cards.map((c) => c.id)));
  assert.equal(cubeFromHash(hash)!.cube.cards.length, cards.length);
  assert.ok(hash.length < 1900, `${hash.length} characters`);
});

test('a link carries the copies, unless the cube is singleton', () => {
  const ids = idsWhere((c) => c.row === 'command', 6), cube: Cube = { ...freshCube('Copies', ids), singleton: false, copies: { [ids[0]]: 3, [ids[1]]: 3, [ids[4]]: 12 } };
  const { cube: got } = cubeFromHash(cubeToHash(cube))!;
  assert.deepEqual([got.singleton, got.copies], [false, cube.copies]);
  assert.deepEqual(cubeFromHash(cubeToHash({ ...cube, singleton: true }))!.cube.copies, {});
  assert.equal(cubeFromHash(cubeToHash({ ...cube, copies: {} }))!.cube.singleton, false);
  for (const m of [5, 'x', { 3: 5 }, { 3: { SOR: '%' } }, { x: { SOR: 'IA' } }]) cubeFromHash(link({ c: { SOR: 'IA' }, m }));
});

test('damaged or hostile links are refused or cleaned', () => {
  for (const hash of ['', '#cube=', '#cube=%%%', '#cube=abc', link({}), link({ c: { SOR: 5 } }), link({ c: { NOPE: 'IA' } }), `#cube=${'A'.repeat(30000)}`]) assert.equal(cubeFromHash(hash), null, hash.slice(0, 40));
  const { cube } = cubeFromHash(link({ c: { SOR: 'IA' }, n: { evil: 1 }, g: { main: 1e300, leader: -5, other: 'x' }, a: 'nope', p: ['x'], t: { x: 'y' }, r: 'yes' }))!;
  assert.equal(cube.name, 'Cube');
  assert.deepEqual(cube.goals, { leader: 0, main: 9999 });
  assert.equal(cube.alignment, undefined);
  assert.equal(cube.aspects.length, 4);
  assert.deepEqual(cube.themes, {});
  assert.equal(cube.rareBases, false);
});
