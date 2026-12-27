// Which printing of a card a cube has.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { byId, cards, code } from '../src/logic/cards.ts';
import { addCards, asInCube, removeCards } from '../src/logic/cube.ts';
import { FORMATS } from '../src/logic/lists.ts';
import { clean, freshCube, merge } from '../src/logic/merge.ts';
import { readList } from '../src/logic/read-list.ts';
import { cubeFromHash, cubeToHash } from '../src/logic/share.ts';
import type { Cube } from '../src/types.ts';

const reprints = cards.filter((card) => card.printings.length > 1);
/** Every reprinted card, as it was first printed. */
const firstPrintings = Object.fromEntries(
  reprints.map((card) => [card.id, code(card.printings[0])]),
);
const cube = addCards(
  freshCube('Old art'),
  reprints.map((card) => card.id),
  firstPrintings,
);
const [{ id }] = reprints;
const shownIn = (some: Cube, cardId: string) => code(asInCube(some, byId.get(cardId)!).printing);

test('the printing that was added goes along with share links, backups and spreadsheets', () => {
  const copies = [
    cubeFromHash(cubeToHash(cube))!.cube,
    readList(FORMATS.json.write(cube)).cube,
    readList(FORMATS.csv.write(cube)).cube,
  ];
  for (const copy of copies) {
    assert.equal(copy.cards.length, cube.cards.length);
    for (const card of reprints) {
      assert.equal(shownIn(copy, card.id), firstPrintings[card.id]);
    }
  }
});

test('a cube from before printings could be picked shows the newest one', () => {
  const { printings: _printings, ...old } = cube;
  const [cleaned] = clean({ cubes: [old] }).cubes;
  assert.deepEqual(cleaned.printings, {});
  assert.equal(shownIn(cleaned, id), code(byId.get(id)!.printing));
});

test('adding a card again keeps its printing, and taking it out forgets it', () => {
  const again = addCards(cube, [id], { [id]: code(byId.get(id)!.printing) });
  assert.equal(shownIn(again, id), firstPrintings[id]);
  assert.ok(!Object.hasOwn(removeCards(cube, [id]).printings, id));
});

test('printings picked on two devices are both kept', () => {
  const [one, two] = reprints;
  const base = { ...freshCube('Both'), id: 'both' };
  const add = (cardId: string) => addCards(base, [cardId], firstPrintings);
  const data = (some: Cube) => ({ cubes: [some], removal: {} });
  const [merged] = merge(data(base), data(add(one.id)), data(add(two.id))).cubes;
  assert.equal(shownIn(merged, one.id), firstPrintings[one.id]);
  assert.equal(shownIn(merged, two.id), firstPrintings[two.id]);
});
