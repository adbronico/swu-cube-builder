// Importing and exporting.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { byId } from '../src/logic/cards.ts';
import { countOf } from '../src/logic/cube.ts';
import { FORMATS } from '../src/logic/lists.ts';
import { freshCube } from '../src/logic/merge.ts';
import { readList } from '../src/logic/read-list.ts';
import { cubeFromHash, cubeToHash } from '../src/logic/share.ts';
import type { Cube } from '../src/types.ts';
import { idsWhere } from './helpers.ts';

const LUKE = 'luke-skywalker#faithful-friend';
const cube: Cube = {
  ...freshCube('Christmas', [
    ...idsWhere((card) => card.kind === 'leader', 3),
    ...idsWhere((card) => card.row === 'command' && card.kind === 'main', 5),
  ]),
  aspects: ['command', 'aggression'],
  alignment: 'heroism',
  rareBases: true,
};
const several: Cube = { ...cube, singleton: false, copies: { [cube.cards[4]]: 3 } };

test('a backup brings back exactly the same cube', () => {
  // These are also names of events, which must not be added because the cube has those aspects.
  assert.ok(byId.has('command') && byId.has('aggression'));
  for (const original of [cube, several]) {
    const { cube: restored, unclear } = readList(FORMATS.json.write(original));
    assert.deepEqual(unclear, []);
    assert.deepEqual({ ...restored, id: '' }, { ...original, id: '' });
  }
});

test('a written card list can be read again, with its copies', () => {
  const { cube: restored } = readList(FORMATS.txt.write(several));
  assert.deepEqual(restored.cards.sort(), [...several.cards].sort());
  assert.equal(restored.singleton, false);
  assert.deepEqual(restored.copies, several.copies);
  assert.ok(!FORMATS.txt.write({ ...several, singleton: true }).includes('3 '));
});

test('a cube of 500 copies of one card survives links and every way to save it', () => {
  const [id] = idsWhere((card) => card.kind === 'main', 1);
  const flock: Cube = { ...freshCube('Flock', [id]), singleton: false, copies: { [id]: 500 } };
  assert.equal(countOf(cubeFromHash(cubeToHash(flock))!.cube, id), 500);
  for (const format of ['txt', 'csv', 'kybercube', 'json'] as const) {
    assert.equal(countOf(readList(FORMATS[format].write(flock)).cube, id), 500, format);
  }
});

test('names, counts, accents and set codes are understood', () => {
  const read = (text: string) => readList(text).cube;
  assert.deepEqual(read('SOR_005').cards, [LUKE]);
  assert.deepEqual(read('1 Luke Skywalker | Faithful Friend').cards, [LUKE]);
  assert.deepEqual(read('3x chirrut imwe, one with the force').cards, [
    'chirrut-imwe#one-with-the-force',
  ]);
  assert.equal(read('SOR_005\n2 SOR_005').copies[LUKE], 3);
});

test("another deck builder's file is read, with its copies", () => {
  const deck = {
    metadata: { name: 'Deck' },
    leader: { id: 'SOR_005', count: 1 },
    deck: [{ id: 'SOR_010', count: 3 }],
  };
  const { cube: read } = readList(JSON.stringify(deck));
  assert.equal(read.name, 'Deck');
  assert.equal(read.cards.length, 2);
  assert.equal(read.singleton, false);
  assert.deepEqual(Object.values(read.copies), [3]);
});

test('CSV has a line per card, ending in its count', () => {
  const [header, ...rows] = FORMATS.csv.write(several).split('\n');
  assert.ok(header.startsWith('Code,Title,Subtitle') && header.endsWith(',Count'));
  assert.equal(rows.length, several.cards.length);
  assert.equal(rows.filter((row) => row.endsWith(',3')).length, 1);
});
