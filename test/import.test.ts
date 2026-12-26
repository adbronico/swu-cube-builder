// Importing what other people wrote: layouts, mistakes, and the settings that are guessed from a list.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { byId, cards, code } from '../src/logic/cards.ts';
import { FORMATS } from '../src/logic/lists.ts';
import { freshCube } from '../src/logic/merge.ts';
import { nameFromFile, readList, readWorkbook, withPicked } from '../src/logic/read-list.ts';
import { readXlsx } from '../src/logic/read-xlsx.ts';
import type { Card } from '../src/types.ts';
import { idsWhere } from './helpers.ts';

const LUKE = 'luke-skywalker#faithful-friend';
const isHero = (card: Card) => card.kind === 'main' && card.col !== 'villainy';
const namesOf = (ids: string[]) => ids.map((id) => byId.get(id)!.name);

/** A zip archive with these files in it, not compressed. */
function zip(files: Record<string, string>): Uint8Array<ArrayBuffer> {
  const parts: Buffer[] = [];
  const list: Buffer[] = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const [path, data] = [Buffer.from(name), Buffer.from(text)];
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(path.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt32LE(data.length, 20);
    entry.writeUInt16LE(path.length, 28);
    entry.writeUInt32LE(at, 42);
    parts.push(local, path, data);
    list.push(entry, path);
    at += local.length + path.length + data.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(at, 16);
  return new Uint8Array(Buffer.concat([...parts, ...list, end]));
}

test('a spreadsheet is read, with its shared texts, gaps and special characters', async () => {
  const bytes = zip({
    'xl/workbook.xml':
      '<workbook><sheets><sheet name="A &amp; B" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':
      '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/sharedStrings.xml':
      '<sst><si><t>Name</t></si><si><r><t>Sabine&apos;s </t></r><r><t>Caf&#233;</t></r></si></sst>',
    'xl/worksheets/sheet1.xml':
      '<worksheet><sheetData><row r="1"><c r="B1" t="s"><v>0</v></c></row><row r="2"/>' +
      '<row r="3"><c r="A3" s="1"/><c r="B3" t="s"><v>1</v></c><c r="D3"><v>5.0</v></c>' +
      '<c r="AA3" t="inlineStr"><is><t>far</t></is></c></row></sheetData></worksheet>',
  });
  const [sheet] = await readXlsx(bytes);
  assert.equal(sheet.name, 'A & B');
  assert.deepEqual(sheet.rows[0], ['', 'Name']);
  assert.deepEqual(sheet.rows[1], []);
  assert.deepEqual(sheet.rows[2].slice(0, 4), ['', "Sabine's Café", '', '5.0']);
  assert.equal(sheet.rows[2][26], 'far');
  await assert.rejects(readXlsx(new Uint8Array([0x50, 0x4b, 1, 2])));
});

test('lists next to each other are all read, and sheets with statistics are ignored', () => {
  const [first, second, third] = namesOf(idsWhere(isHero, 3));
  const list = {
    name: 'List',
    rows: [
      ['Version', '2.0'],
      [],
      ['', 'Card name', 'Type', 'Aspects', '', 'Comments', '', 'Card name', 'Type'],
      ['', first, 'Unit', 'R', 'W', 'my favorite', '', third, 'Unit'],
      ['', second, 'Unit', 'R'],
      ['', 'Total', '3'],
    ],
  };
  const statistics = {
    name: 'Numbers',
    rows: [
      ['', 'Events', '5'],
      ['Total', '9'],
    ],
  };
  const { cube, unclear } = readWorkbook([list, statistics, { ...list, name: 'Older' }]);
  assert.deepEqual(namesOf(cube.cards).sort(), [first, second, third].sort());
  assert.deepEqual(unclear, []);
  assert.equal(cube.singleton, true); // the second copy of the sheet was not added on top
});

test('other facts in a table tell cards with the same title apart', () => {
  const versions = [...Map.groupBy(cards, (card) => card.title).values()].find(
    (list) => list.length === 2 && list[0].cost !== list[1].cost,
  )!;
  for (const card of versions) {
    const { cube } = readList(`Name\tCost\n${card.title}\t${card.cost}`);
    assert.deepEqual(cube.cards, [card.id]);
  }
});

test('a name and a set code help each other, and are asked about if they disagree', () => {
  const vanquish = byId.get('vanquish')!;
  const itsCode = code(vanquish.printings[0]);
  const idsIn = (text: string) => readList(text).cube.cards;
  assert.deepEqual(idsIn(`Vanquish ${itsCode}`), ['vanquish']);
  assert.deepEqual(idsIn('Vanquish SOR_999'), ['vanquish']); // no such number
  assert.deepEqual(idsIn(`Vanqish ${itsCode}`), ['vanquish']); // a mistake in the name
  assert.deepEqual(idsIn(`Name,Set,Number\nVanquish,SOR,999\nX,SOR,5`), ['vanquish', LUKE]);

  const { cube, unclear } = readList('Vanquish SOR_005');
  assert.deepEqual(cube.cards, []);
  assert.deepEqual(
    unclear[0].suggestions.map(({ id }) => id),
    ['vanquish', LUKE],
  );
});

test('a typing mistake gets a suggestion, and nothing is dropped without a word', () => {
  const { cube, unclear } = readList('Luke Skywaker, Faithful Freind\nLuke Skywalker\nzzzzqqq');
  assert.deepEqual(cube.cards, []);
  const [typo, manyVersions, unknown] = unclear;
  assert.equal(typo.suggestions[0].id, LUKE);
  assert.equal(typo.isLikely, true);
  assert.ok(manyVersions.suggestions.length > 1 && !manyVersions.isLikely);
  assert.deepEqual([unknown.text, unknown.suggestions], ['zzzzqqq', []]);
  assert.equal(readList('null').cube.cards.length, 0);
});

test('headings, bullets and counts in a list are understood', () => {
  const text = 'Leaders (1):\n- SOR_005\n# comment\nEvents\n* Vanquish x3\n2 Open Fire';
  const { cube, unclear, repeated } = readList(text);
  assert.deepEqual(unclear, []);
  assert.deepEqual(cube.cards, [LUKE, 'vanquish', 'open-fire']);
  assert.deepEqual(cube.copies, { vanquish: 3, 'open-fire': 2 });
  assert.equal(repeated.length, 2);
  assert.equal(cube.singleton, false);
});

test('the number of players, the side and whether leaders count follow from the cards', () => {
  const main = namesOf(idsWhere(isHero, 180));
  const leaders = namesOf(idsWhere((card) => card.kind === 'leader', 20));
  const onTop = readList([...leaders, ...main].join('\n'));
  assert.equal(onTop.players, 4);
  assert.equal(onTop.cube.draft.leadersInTotal, false);
  assert.deepEqual(onTop.cube.goals, { leader: 20, main: 180 });
  assert.equal(onTop.cube.alignment, 'heroism');

  const counted = readList([...leaders.slice(0, 12), ...main.slice(0, 168)].join('\n'));
  assert.equal(counted.players, 4);
  assert.equal(counted.cube.draft.leadersInTotal, true);
  assert.equal(counted.cube.goals.main, 180);
});

test('one card listed twice in a large list looks like a mistake, and not like copies', () => {
  const names = namesOf(idsWhere(isHero, 100));
  const { cube, repeated } = readList([...names, names[0]].join('\n'));
  assert.equal(cube.singleton, true);
  assert.equal(repeated.length, 1);
});

test("this page's own CSV is read again, with its copies", () => {
  const ids = idsWhere(isHero, 30);
  const copies = { [ids[2]]: 4 };
  const original = { ...freshCube('Own', ids), singleton: false, copies };
  const { cube, unclear } = readList(FORMATS.csv.write(original));
  assert.deepEqual(unclear, []);
  assert.deepEqual(cube.cards.toSorted(), ids.toSorted());
  assert.deepEqual(cube.copies, copies);
});

test('cards picked for unclear lines are added to those found', () => {
  const cube = withPicked(freshCube('Test', [LUKE]), [
    { id: LUKE, count: 1 },
    { id: 'vanquish', count: 1 },
  ]);
  assert.deepEqual(cube.cards, [LUKE, 'vanquish']);
  assert.deepEqual(cube.copies, { [LUKE]: 2 });

  const leaders = idsWhere((card) => card.kind === 'leader', 17);
  const full = freshCube('Full', leaders.slice(1));
  assert.equal(withPicked(full, [{ id: leaders[0], count: 1 }]).goals.leader, 17);
});

test("a file's name gives the cube a name", () => {
  assert.equal(nameFromFile('Hero_Cube_cardlist_and_data_new_version.xlsx'), 'Hero Cube');
  assert.equal(nameFromFile('list.csv'), 'list');
});
