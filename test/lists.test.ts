import assert from 'node:assert/strict';
import { test } from 'node:test';
import { byId } from '../src/logic/cards.ts';
import { FORMATS, readList } from '../src/logic/lists.ts';
import { freshCube } from '../src/logic/merge.ts';
import type { Cube } from '../src/types.ts';
import { idsWhere } from './helpers.ts';

const cube: Cube = { ...freshCube('Christmas', [...idsWhere((c) => c.kind === 'leader', 3), ...idsWhere((c) => c.row === 'command' && c.kind === 'main', 5)]), aspects: ['command', 'aggression'], alignment: 'heroism', rareBases: true };

test('a backup brings back exactly the same cube', () => {
  const { cube: back, missed } = readList(FORMATS.json.write(cube));
  assert.deepEqual(missed, []);
  assert.deepEqual({ ...back, id: 0 }, { ...cube, id: 0 });
});

test('a backup\'s aspects are not mistaken for the events named after them', () => {
  assert.ok(byId.has('command') && byId.has('aggression'));
  assert.ok(!readList(FORMATS.json.write(cube)).cube.cards.includes('command'));
});

test('a written card list can be read again', () => {
  assert.deepEqual(readList(FORMATS.txt.write(cube)).cube.cards.sort(), [...cube.cards].sort());
});

test('names, counts, accents and set codes are understood', () => {
  const read = (line: string) => readList(line).cube.cards;
  assert.deepEqual(read('SOR_005'), ['luke-skywalker#faithful-friend']);
  assert.deepEqual(read('1 Luke Skywalker | Faithful Friend'), ['luke-skywalker#faithful-friend']);
  assert.deepEqual(read('3x chirrut imwe, one with the force'), read('Chirrut Îmwe | One With The Force'));
  assert.equal(read('chirrut imwe, one with the force').length, 1);
});

test('copies are written and read again', () => {
  const several: Cube = { ...cube, singleton: false, copies: { [cube.cards[4]]: 3 } };
  for (const format of ['txt', 'json'] as const) {
    const { cube: back } = readList(FORMATS[format].write(several));
    assert.deepEqual([back.singleton, back.copies], [false, several.copies], format);
  }
  assert.ok(FORMATS.csv.write(several).split('\n').some((line) => line.endsWith(',3')));
  assert.ok(!FORMATS.txt.write({ ...several, singleton: true }).includes('3 '));
  const deck = readList(JSON.stringify({ deck: [{ id: 'SOR_010', count: 3 }] })).cube;
  assert.deepEqual([deck.singleton, Object.values(deck.copies)], [false, [3]]);
  assert.equal(readList('SOR_005\n2 SOR_005').cube.copies['luke-skywalker#faithful-friend'], 3);
});

test('unknown and ambiguous lines are reported', () => {
  const { cube: found, missed } = readList('No Such Card\nLuke Skywalker');
  assert.equal(found.cards.length, 0);
  assert.equal(missed[0].versions, 0);
  assert.ok(missed[1].versions > 1);
});

test('a deck of objects with ids is read', () => {
  assert.equal(readList(JSON.stringify({ metadata: { name: 'Deck' }, leader: { id: 'SOR_005', count: 1 }, deck: [{ id: 'SOR_010', count: 1 }] })).cube.cards.length, 2);
  assert.equal(readList('null').cube.cards.length, 0);
});

test('CSV has a line per card and quotes commas', () => {
  const lines = FORMATS.csv.write(cube).split('\n');
  assert.equal(lines.length, cube.cards.length + 1);
  assert.ok(lines[0].startsWith('Code,Title,Subtitle'));
});
