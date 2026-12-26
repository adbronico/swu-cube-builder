// The Excel and KyberCube exports.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crc32 } from 'node:zlib';
import { byId, code } from '../src/logic/cards.ts';
import { FORMATS } from '../src/logic/lists.ts';
import { freshCube } from '../src/logic/merge.ts';
import { writeXlsx } from '../src/logic/xlsx-writer.ts';
import type { Cube } from '../src/types.ts';
import { idsWhere } from './helpers.ts';

const CHIRRUT = 'chirrut-imwe#one-with-the-force';
const [QUOTED] = idsWhere((card) => card.title.includes('"'), 1);
const [REPRINTED] = idsWhere((card) => card.printings.length > 1 && card.kind === 'main', 1);
const cube: Cube = {
  ...freshCube('Tom & "Jerry" <3 é', [...new Set([CHIRRUT, QUOTED, REPRINTED])]),
  singleton: false,
  copies: { [CHIRRUT]: 3 },
};

/** The files in a zip, read from the directory at its end as other programs do. Checks each one's checksum. */
function unzip(bytes: Uint8Array): Map<string, string> {
  const buffer = Buffer.from(bytes);
  const end = buffer.length - 22;
  assert.equal(buffer.readUInt32LE(end), 0x06054b50);
  const files = new Map<string, string>();
  let entry = buffer.readUInt32LE(end + 16);
  for (let left = buffer.readUInt16LE(end + 10); left > 0; left--) {
    assert.equal(buffer.readUInt32LE(entry), 0x02014b50);
    const size = buffer.readUInt32LE(entry + 24);
    const nameLength = buffer.readUInt16LE(entry + 28);
    const name = buffer.toString('utf8', entry + 46, entry + 46 + nameLength);
    const local = buffer.readUInt32LE(entry + 42);
    assert.equal(buffer.readUInt32LE(local), 0x04034b50);
    const start = local + 30 + buffer.readUInt16LE(local + 26);
    const data = buffer.subarray(start, start + size);
    assert.equal(crc32(data), buffer.readUInt32LE(entry + 16), `checksum of ${name}`);
    files.set(name, data.toString('utf8'));
    entry += 46 + nameLength;
  }
  assert.equal(entry, end);
  return files;
}

const unescape = (text: string) =>
  text
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&amp;', '&');

/** A sheet's cells by their place, such as A1. Numbers only if the file says they are numbers. */
function cellsOf(sheet: string): Map<string, string | number> {
  const cells = sheet.matchAll(/<c r="(\w+)"[^>]*>(?:<v>([^<]*)<\/v>|<is><t[^>]*>([^<]*)<\/t>)/g);
  return new Map(
    [...cells].map(([, place, number, text]) => [
      place,
      number === undefined ? unescape(text) : Number(number),
    ]),
  );
}

const sheetOf = (bytes: Uint8Array, id: number) =>
  unzip(bytes).get(`xl/worksheets/sheet${id}.xml`) ?? '';

test('the Excel file has a row per card, with costs and counts as numbers', () => {
  const sheet = sheetOf(FORMATS.xlsx.write(cube), 1);
  const cells = cellsOf(sheet);
  const header = [...'ABCDEFGHIJKLM'].map((column) => cells.get(`${column}1`));
  assert.equal(header.join(','), FORMATS.csv.write(cube).split('\n')[0]);

  const chirrut = byId.get(CHIRRUT)!;
  const row = [2, 3, 4].find((number) => cells.get(`A${number}`) === code(chirrut.printing));
  assert.equal(cells.get(`B${row}`), 'Chirrut Îmwe');
  assert.equal(cells.get(`E${row}`), chirrut.cost);
  assert.equal(cells.get(`M${row}`), 3);
  assert.ok([2, 3, 4].some((number) => cells.get(`B${number}`) === byId.get(QUOTED)!.title));
  assert.ok(sheet.includes('state="frozen"'));
});

test("the Excel file's second sheet has the cube's name and packs", () => {
  const cells = cellsOf(sheetOf(FORMATS.xlsx.write(cube), 2));
  const facts = new Map(
    [2, 3, 4, 5, 6, 7].map((row) => [cells.get(`A${row}`), cells.get(`B${row}`)]),
  );
  assert.equal(facts.get('Name'), cube.name);
  assert.equal(facts.get('Packs per player'), cube.draft.packs);
  assert.equal(facts.get('Cards per pack'), cube.draft.size);
});

test('characters that Excel cannot open are left out, and emoji are kept', () => {
  const sheet = sheetOf(writeXlsx([{ name: 'A', rows: [['a\u0000\u000bb\uffff & 🎲']] }]), 1);
  assert.equal(cellsOf(sheet).get('A1'), 'ab & 🎲');
});

test('an empty cube can still be exported', () => {
  const empty = freshCube('Empty', []);
  assert.equal(cellsOf(sheetOf(FORMATS.xlsx.write(empty), 1)).get('A2'), undefined);
  assert.equal(FORMATS.kybercube.write(empty).split('\n').length, 1);
});

test('KyberCube gets the columns it looks for, with copies and first printings', () => {
  const [header, ...rows] = FORMATS.kybercube.write(cube).split('\n');
  assert.equal(header, 'Card Title,Card Subtitle,Quantity,Set,Card Number');
  assert.equal(rows.length, cube.cards.length);

  const { set, number } = byId.get(CHIRRUT)!.printings[0];
  assert.ok(rows.includes(`Chirrut Îmwe,One With The Force,3,${set},${number}`));
  const [first] = byId.get(REPRINTED)!.printings;
  assert.ok(rows.some((row) => row.endsWith(`,1,${first.set},${first.number}`)));
  const quoted = byId.get(QUOTED)!.title.replaceAll('"', '""');
  assert.ok(rows.some((row) => row.startsWith(`"${quoted}",`)));
});
