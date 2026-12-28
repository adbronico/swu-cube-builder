// Packaged cards: the ones that come with a leader, instead of being in the packs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupsOf, packageGroups, pictureGroups } from '../src/logic/card-groups.ts';
import { makeList } from '../src/logic/card-list.ts';
import { byId, code } from '../src/logic/cards.ts';
import {
  addCards,
  addDeck,
  cycleCard,
  deckOf,
  removeCards,
  withCount,
  withPackaged,
  withPackagedCards,
  withSingleton,
} from '../src/logic/cube.ts';
import { NO_FILTERS, togglePick } from '../src/logic/filters.ts';
import { FORMATS } from '../src/logic/lists.ts';
import { fromSharedData, toSharedDoc } from '../src/logic/live-links.ts';
import { MAX_COPIES, MAX_PACKAGED, clean, freshCube, merge } from '../src/logic/merge.ts';
import { cardsToPackage, packageOf, packagesIn } from '../src/logic/packages.ts';
import { readList, readWorkbook } from '../src/logic/read-list.ts';
import { readXlsx } from '../src/logic/read-xlsx.ts';
import { cubeFromHash, cubeToHash } from '../src/logic/share.ts';
import type { Card, Cube } from '../src/types.ts';
import { idsWhere } from './helpers.ts';

const [leader, otherLeader] = idsWhere((card) => card.type === 'leader', 2);
const [first, second, third] = idsWhere(
  (card) => card.kind === 'main' && card.printings.length === 1,
  3,
);
const cardOf = (id: string) => byId.get(id)!;
const start = withPackagedCards(freshCube('Test', [leader, otherLeader, first, second]), true);
/** What comes with a leader, by id. */
const comesWith = (cube: Cube, id = leader) =>
  Object.fromEntries(packageOf(cube, id).map(({ card, count }) => [card.id, count]));
const many = withSingleton(start, false);

test('in a singleton cube, a packaged card leaves the packs and cannot be added again', () => {
  const cube = withPackaged(start, leader, cardOf(first), 1);
  assert.deepEqual(cube.cards, [leader, otherLeader, second]);
  assert.equal(deckOf(cube).length, 3);
  assert.deepEqual(comesWith(cube), { [first]: 1 });
  assert.deepEqual(addCards(cube, [first, third]).cards, [...cube.cards, third]);
  assert.equal(cycleCard(cube, cardOf(first)), cube);

  const freed = withPackaged(cube, leader, cardOf(first), 0);
  assert.deepEqual(freed.modifications.packages, {});
  assert.ok(addCards(freed, [first]).cards.includes(first));
});

test('without singleton, a packaged card is extra to the ones in the packs, and can have copies', () => {
  const packs = withCount(many, first, 3);
  const cube = withPackaged(packs, leader, cardOf(first), 2);
  assert.equal(deckOf(cube).length, deckOf(packs).length);
  assert.deepEqual(comesWith(cube), { [first]: 2 });
  assert.deepEqual(comesWith(withPackaged(cube, leader, cardOf(first), 1e9)), {
    [first]: MAX_COPIES,
  });

  // Switching to singleton leaves one of it, with the leader.
  const single = withSingleton(cube, true);
  assert.ok(!single.cards.includes(first));
  assert.deepEqual(comesWith(single), { [first]: 1 });
});

test('a card can come with several leaders, and leaves the cube with the last of them', () => {
  const one = withPackaged(start, leader, cardOf(first), 1);
  const both = withPackaged(one, otherLeader, cardOf(first), 1);
  assert.equal(packagesIn(both).length, 2);
  const without = removeCards(both, [leader]);
  assert.deepEqual(
    packagesIn(without).map((item) => item.leader.id),
    [otherLeader],
  );
  assert.equal(packagesIn(addCards(without, [leader])).length, 2);
});

test('clicking a leader out of the cube and back in keeps its packaged cards', () => {
  const cube = withPackaged(start, leader, cardOf(third), 1);
  const click = (current: Cube) => clean({ cubes: [cycleCard(current, cardOf(leader))] }).cubes[0];
  const out = click(cube);
  assert.deepEqual(packagesIn(out), []);
  assert.ok(addCards(out, [third]).cards.includes(third)); // it is free meanwhile
  const back = click(click(out));
  assert.deepEqual(comesWith(back), { [third]: 1 });
  assert.equal(packagesIn(back).length, 1);

  // Others do not get to see what a leader outside the cube had.
  assert.ok(!toSharedDoc(out, 1, false).data.includes(`"${third}":1`));
  assert.deepEqual(cubeFromHash(cubeToHash(out))!.cube.modifications.packages, {});
});

test('a leader that comes back takes nothing out of the packs', () => {
  const cube = withPackaged(
    withPackaged(start, leader, cardOf(first), 1),
    leader,
    cardOf(third),
    1,
  );
  const meanwhile = addCards(removeCards(cube, [leader]), [first]);
  const back = addCards(meanwhile, [leader]);
  assert.ok(back.cards.includes(first));
  assert.deepEqual(comesWith(back), { [third]: 1 });
});

test('switching packaged cards off keeps them for later, but frees the cards', () => {
  const cube = withPackaged(start, leader, cardOf(first), 1);
  const off = withPackagedCards(cube, false);
  assert.deepEqual(packagesIn(off), []);
  const added = addCards(off, [first]);
  assert.ok(added.cards.includes(first));
  const on = withPackagedCards(added, true);
  assert.deepEqual(comesWith(on), { [first]: 1 });
  assert.ok(!on.cards.includes(first));
});

test('a packaged card is apart from the undecided cards and the ones in the packs', () => {
  const isListed = (cube: Cube, show: string) => {
    const filters =
      show === 'maybe'
        ? NO_FILTERS
        : togglePick({ ...NO_FILTERS, view: 'all' as const }, 'show', show);
    const list = makeList({ ...filters, view: 'all' }, { cube, removal: {} });
    return list.shown.some((card) => card.id === third);
  };
  const options = { alignment: 'both' as const };
  const cube = { ...withPackaged(start, leader, cardOf(third), 1), ...options };
  assert.equal(isListed({ ...start, ...options }, 'maybe'), true);
  assert.equal(isListed(cube, 'maybe'), false);
  assert.equal(isListed({ ...cube, singleton: false }, 'maybe'), true);

  // It is not under "In cube", but under a button of its own.
  assert.equal(isListed(cube, 'in'), false);
  assert.equal(isListed(cube, 'packaged'), true);
  assert.equal(isListed(withPackagedCards(cube, false), 'packaged'), false);

  // Without singleton it can be in the packs too, and is then under both.
  const both = addCards({ ...cube, singleton: false }, [third]);
  assert.equal(isListed(both, 'in'), true);
  assert.equal(isListed(both, 'packaged'), true);
});

test('packaged cards survive share links, live links and backups, with their printing', () => {
  const reprinted = cardOf(
    idsWhere((card) => card.kind === 'main' && card.printings.length > 1, 1)[0],
  );
  const old = { ...reprinted, printing: reprinted.printings[0] };
  let cube = withPackaged(many, leader, old, 3);
  cube = withPackaged(cube, otherLeader, cardOf(first), 1);
  const copies = {
    link: cubeFromHash(cubeToHash(cube))!.cube,
    live: fromSharedData(toSharedDoc(cube, 1, false).data)!.cube,
    backup: readList(FORMATS.json.write(cube)).cube,
  };
  for (const [name, copy] of Object.entries(copies)) {
    assert.deepEqual(copy.modifications, cube.modifications, name);
    assert.equal(copy.printings[old.id], code(old.printing), name);
    assert.equal(deckOf(copy).length, deckOf(cube).length, name);
  }

  // What is switched off is the author's own business.
  const off = withPackagedCards(cube, false);
  assert.deepEqual(cubeFromHash(cubeToHash(off))!.cube.modifications.packages, {});
  assert.ok(!toSharedDoc(off, 1, false).data.includes(`"${first}":1`));
});

test('an Excel file names the packaged cards, and importing it does not put them in the packs', async () => {
  const cube = withPackaged(start, leader, cardOf(third), 1);
  const sheets = await readXlsx(FORMATS.xlsx.write(cube));
  assert.ok(
    sheets.some(({ rows }) => rows.flat().some((cell) => cell.includes(cardOf(third).name))),
  );
  const { cube: read, unclear } = readWorkbook(sheets);
  assert.deepEqual(read.cards.toSorted(), cube.cards.toSorted());
  assert.deepEqual(unclear, []);
});

test('a preview shows packaged cards right under their leader, and finds them by name', () => {
  let cube = withPackaged(start, leader, cardOf(third), 1);
  cube = withPackaged(cube, otherLeader, cardOf(third), 1);
  cube = withPackaged(cube, otherLeader, cardOf(first), 1);
  const shown = (isShown?: (card: Card) => boolean) =>
    Object.fromEntries(
      pictureGroups(cube, 'cost', isShown)
        .flatMap(({ parts }) => parts.flatMap(({ lines }) => lines))
        .map(({ card, packaged = [] }) => [card.id, packaged.map((own) => own.card.id)]),
    );
  assert.deepEqual(shown(), { [leader]: [third], [otherLeader]: [third, first], [second]: [] });
  assert.deepEqual(
    shown((card) => card.id === first),
    { [otherLeader]: [first] },
  );
  assert.deepEqual(
    shown((card) => card.id === otherLeader),
    { [otherLeader]: [third, first] },
  );
});

test('every leader with a card of its own is counted', () => {
  const leaders = idsWhere((card) => card.type === 'leader', 16);
  const own = idsWhere((card) => card.kind === 'main', 16);
  const empty = withPackagedCards(freshCube('Test', leaders), true);
  const cube = leaders.reduce(
    (current, id, index) => withPackaged(current, id, cardOf(own[index]), 1),
    empty,
  );
  assert.equal(packagesIn(cube).length, 16);
  assert.equal(packagesIn(clean({ cubes: [cube] }).cubes[0]).length, 16);
});

test('packages changed on two devices are both kept, and undo takes back only its own', () => {
  const dataOf = (cube: Cube) => clean({ cubes: [cube] });
  const base = dataOf(withPackaged(start, leader, cardOf(first), 1));
  const mine = dataOf(withPackaged(base.cubes[0], leader, cardOf(second), 1));
  const theirs = dataOf(withPackaged(base.cubes[0], otherLeader, cardOf(third), 1));
  const [merged] = merge(base, mine, theirs).cubes;
  assert.deepEqual(comesWith(merged), { [first]: 1, [second]: 1 });
  assert.deepEqual(comesWith(merged, otherLeader), { [third]: 1 });
  assert.ok(!merged.cards.includes(second));

  // Undo is a merge in reverse.
  const [undone] = merge(mine, base, dataOf(merged)).cubes;
  assert.deepEqual(comesWith(undone), { [first]: 1 });
  assert.ok(undone.cards.includes(second));
  assert.deepEqual(comesWith(undone, otherLeader), { [third]: 1 });

  // One device packages a card while the other adds it to the packs.
  const added = dataOf(addCards(base.cubes[0], [third]));
  const [apart] = merge(base, theirs, added).cubes;
  assert.ok(!apart.cards.includes(third));
  assert.deepEqual(comesWith(apart, otherLeader), { [third]: 1 });
});

test('adding a cube to another brings its packages, but takes nothing out of the packs', () => {
  const from = withPackaged(
    withPackaged(start, leader, cardOf(first), 1),
    leader,
    cardOf(third),
    1,
  );
  const cube = addDeck(freshCube('Mine', [first]), from);
  assert.ok(cube.cards.includes(first));
  assert.deepEqual(comesWith(cube), { [third]: 1 });
  assert.equal(cube.modifications.packagedCards, true);
});

test('an old cube has no modifications, and damaged ones are cleaned', () => {
  const { modifications: _none, ...old } = freshCube('Old', [leader, first]);
  const read = (modifications: unknown) => clean({ cubes: [{ ...old, modifications }] }).cubes[0];
  assert.deepEqual(read(undefined).modifications, { packagedCards: false, packages: {} });
  const ids = idsWhere((card) => card.kind === 'main', MAX_PACKAGED + 10);
  const packages = {
    [leader]: { [second]: -1, [third]: 1e9, [otherLeader]: 1, x: 'many', y: 1.5 },
    [first]: { [second]: 1 }, // not a leader
    'no-such-leader': { [second]: 1 }, // neither known nor in the cube
    ['__proto__']: { [second]: 1 },
  };
  assert.deepEqual(read({ packagedCards: 'yes', packages }).modifications, {
    packagedCards: false,
    packages: { [leader]: { [third]: MAX_COPIES } },
  });
  const full = read({ packages: { [leader]: Object.fromEntries(ids.map((id) => [id, 1])) } });
  assert.equal(Object.keys(full.modifications.packages[leader]).length, MAX_PACKAGED);
});

test('packaged cards are listed by leader, apart from the rest, and are found by name', () => {
  const cube = withPackaged(many, leader, cardOf(third), 2);
  const [group] = packageGroups(cube);
  assert.equal(group.count, 2);
  assert.deepEqual(
    group.parts.map((part) => part.title),
    [`With ${cardOf(leader).name}`],
  );
  const total = groupsOf(cube).reduce((sum, item) => sum + item.count, 0);
  assert.equal(total, deckOf(cube).length);

  const { title } = cardOf(first);
  const found = cardsToPackage(cube, leader, title);
  assert.ok(found[0].name.includes(title) && found.every((card) => card.type !== 'leader'));
  assert.ok(!cardsToPackage(cube, leader, cardOf(third).name).some(({ id }) => id === third));
});
