// Importing what other people wrote: layouts, mistakes, and the settings that are guessed from a list.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { byId, cards, code } from '../src/logic/cards.ts';
import { deckOf } from '../src/logic/cube.ts';
import { FORMATS } from '../src/logic/lists.ts';
import { MAX_COPIES, freshCube } from '../src/logic/merge.ts';
import { nameFromFile, readList, readWorkbook, withPicked } from '../src/logic/read-list.ts';
import { readXlsx } from '../src/logic/read-xlsx.ts';
import { listOf } from '../src/logic/text.ts';
import { zip } from '../src/logic/zip.ts';
import type { Card } from '../src/types.ts';
import { idsWhere } from './helpers.ts';

const LUKE = 'luke-skywalker#faithful-friend';
const isHero = (card: Card) => card.kind === 'main' && card.col !== 'villainy';
const namesOf = (ids: string[]) => ids.map((id) => byId.get(id)!.name);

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
      '<c r="AA3" t="inlineStr"><is><t>far &constructor;</t></is></c></row></sheetData></worksheet>',
  });
  const [sheet] = await readXlsx(bytes);
  assert.equal(sheet.name, 'A & B');
  assert.deepEqual(sheet.rows[0], ['', 'Name']);
  assert.deepEqual(sheet.rows[1], []);
  assert.deepEqual(sheet.rows[2].slice(0, 4), ['', "Sabine's Café", '', '5.0']);
  assert.equal(sheet.rows[2][26], 'far &constructor;'); // not a character, so it stays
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

test('every export can be imported again, with its cards and copies', async () => {
  // Including names with quotes, accents and commas, and titles that several cards share.
  const ids = [...new Set([...idsWhere(() => true, 400), ...idsWhere(isHero, 700)])];
  const copies = { [ids[2]]: 4 };
  const original = { ...freshCube('Own', ids), singleton: false, copies };
  const { txt, csv, kybercube, json, xlsx } = FORMATS;
  const results = {
    txt: readList(txt.write(original)),
    csv: readList(csv.write(original)),
    kybercube: readList(kybercube.write(original)),
    json: readList(json.write(original)),
    xlsx: readWorkbook(await readXlsx(xlsx.write(original))),
  };
  for (const [format, { cube, unclear }] of Object.entries(results)) {
    assert.deepEqual(unclear, [], format);
    assert.deepEqual(cube.cards.toSorted(), ids.toSorted(), format);
    assert.deepEqual(cube.copies, copies, format);
  }
});

test('cards picked for unclear lines are added to those found', () => {
  const cube = withPicked(freshCube('Test', [LUKE]), [
    { card: byId.get(LUKE)!, count: 1 },
    { card: byId.get('vanquish')!, count: 1 },
  ]);
  assert.deepEqual(cube.cards, [LUKE, 'vanquish']);
  assert.deepEqual(cube.copies, { [LUKE]: 2 });

  const leaders = idsWhere((card) => card.kind === 'leader', 17);
  const full = freshCube('Full', leaders.slice(1));
  assert.equal(withPicked(full, [{ card: byId.get(leaders[0])!, count: 1 }]).goals.leader, 17);
});

test('a card picked for an unclear line keeps the printing that the line named', () => {
  const reprinted = cards.find((card) => card.kind === 'main' && card.printings.length > 1)!;
  const [oldest] = reprinted.printings;
  const { cube, unclear } = readList(`SOR_005\nLuke Skywalker, Faithful Friend ${code(oldest)}`);
  const [{ suggestions, count }] = unclear;
  const card = suggestions.find(({ id }) => id === reprinted.id)!;
  assert.equal(withPicked(cube, [{ card, count }]).printings[card.id], code(oldest));
});

test('a list that asks for billions of a card gets as many as a cube can have', () => {
  const { cube, unclear, players } = readList('Name,Count\nVanquish,1e999\nzzzzqqq,99999999999');
  assert.ok(players < 100);
  assert.equal(unclear[0].count, MAX_COPIES);
  const twice = [unclear[0], unclear[0]].map(({ count }) => ({ card: byId.get(LUKE)!, count }));
  assert.equal(deckOf(withPicked({ ...cube, singleton: false }, twice)).length, MAX_COPIES + 1);

  const hostile = readList('{"cards":["zzzzqqq"],"copies":{"zzzzqqq":1e999}}');
  assert.ok(Number.isFinite(hostile.players));
  assert.equal(readList('{"id":"SOR_005","count":-7}').cube.cards.length, 1);
});

test('a file with thousands of levels, or odd words, does not break the import', () => {
  const deep = '['.repeat(50_000) + ']'.repeat(50_000);
  assert.deepEqual(readList(deep).cube.cards, []);
  const { cube } = readList('Name,Aspect\nVanquish,constructor');
  assert.deepEqual(cube.cards, ['vanquish']);
});

test('cards named in a message keep the commas in their names', () => {
  const [luke, vanquish] = namesOf([LUKE, 'vanquish']);
  assert.equal(listOf([luke]), luke);
  assert.equal(listOf([vanquish, luke]), `${vanquish} and ${luke}`);
  assert.equal(listOf([vanquish, vanquish, luke]), `${vanquish}, ${vanquish} and ${luke}`);
});

test('lines may end as on any computer', () => {
  for (const end of ['\n', '\r\n', '\r']) {
    assert.equal(readList(`Vanquish${end}Open Fire`).cube.cards.length, 2);
    assert.deepEqual(readList(`Name,Count${end}Vanquish,2`).cube.copies, { vanquish: 2 });
  }
});

test("a file's name gives the cube a name", () => {
  assert.equal(nameFromFile('Hero_Cube_cardlist_and_data_new_version.xlsx'), 'Hero Cube');
  assert.equal(nameFromFile('list.csv'), 'list');
});
