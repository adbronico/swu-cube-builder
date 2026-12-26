// Share links. Anyone can write one, so what is in it is never trusted.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cards } from '../src/logic/cards.ts';
import { freshCube } from '../src/logic/merge.ts';
import { cubeFromHash, cubeToHash } from '../src/logic/share.ts';
import type { Cube } from '../src/types.ts';
import { idsWhere } from './helpers.ts';

/** An old link with this inside, whether or not the page ever wrote such a one. */
const linkWith = (contents: unknown) =>
  `#cube=${Buffer.from(JSON.stringify(contents)).toString('base64url')}`;
/** The cube that someone gets from another person's link. */
const sent = (cube: Cube) => cubeFromHash(cubeToHash(cube))!.cube;

test('a link carries the whole cube, except the notes', () => {
  const cube: Cube = {
    ...freshCube(
      'Fête & <b>fun</b>',
      idsWhere((card) => card.row === 'cunning', 200),
    ),
    description: 'Zażółć & <i>',
    aspects: ['cunning'],
    alignment: 'both',
    rareBases: true,
    uncapLeaders: true,
    draft: { packs: 4, size: 11, leadersInTotal: true },
    themes: { 'aggression|cunning|heroism': 'pilot' },
  };
  const received = sent({ ...cube, notes: 'Only mine' });
  assert.notEqual(received.id, cube.id);
  const comparable = ({ cards: ids, ...rest }: Cube) => ({
    ...rest,
    id: '',
    cards: ids.toSorted(),
  });
  assert.deepEqual(comparable(received), comparable(cube));
});

test('the notes only go along if the person chooses so', () => {
  const cube: Cube = { ...freshCube('Notes', ['vanquish']), notes: '# How to draft' };
  assert.equal(sent(cube).notes, '');
  assert.equal(cubeFromHash(cubeToHash(cube, true))!.cube.notes, '# How to draft');
});

test('links that people shared before links got shorter keep working', () => {
  // Written out, because a test that writes and reads its own links would not notice a letter changing its meaning.
  const { cube, missed } = cubeFromHash(
    linkWith({
      v: 1,
      n: 'Old link',
      d: 'About it',
      g: { leader: 8, main: 90 },
      a: 'villainy',
      p: ['command'],
      r: true,
      u: true,
      t: { 'command|cunning|villainy': 'pilot' },
      m: { 3: { SOR: 'IA' } }, // number 5 of the set
      c: { SOR: 'IAQ' }, // numbers 5 and 10
    }),
  )!;
  const [luke, other] = cube.cards;
  assert.equal(missed, 0);
  assert.equal(luke, 'luke-skywalker#faithful-friend');
  assert.equal(cards.find((card) => card.id === other)?.printings[0].number, 10);
  assert.deepEqual(
    { ...cube, id: '' },
    {
      ...freshCube('Old link', [luke, other]),
      id: '',
      description: 'About it',
      goals: { leader: 8, main: 90 },
      draft: { packs: 5, size: 9, leadersInTotal: false },
      alignment: 'villainy',
      aspects: ['command'],
      rareBases: true,
      uncapLeaders: true,
      themes: { 'command|cunning|villainy': 'pilot' },
      singleton: false,
      copies: { [luke]: 3 },
    },
  );
});

test('short links that people already shared keep working', () => {
  // Written out for the same reason. If this fails, change the code back, and not the link.
  const { cube, missed } = cubeFromHash(
    '#c=QntjIQNjS3NbkRopFwgEdwZiR7ImQiOiJBYm91dCBpdCIsIm8iOiJOIiwidCI6eyJjb21tYW5kfGN1bm5pbmd8dmlsbGFpbnkiOiJwaWxvdCJ9fQ',
  )!;
  const [luke, other] = cube.cards;
  assert.equal(missed, 0);
  assert.equal(luke, 'luke-skywalker#faithful-friend');
  assert.equal(cards.find((card) => card.id === other)?.printings[0].number, 10);
  assert.deepEqual(
    { ...cube, id: '' },
    {
      ...freshCube('Old link', [luke, other]),
      id: '',
      description: 'About it',
      notes: 'N',
      goals: { leader: 8, main: 90 },
      draft: { packs: 4, size: 11, leadersInTotal: true },
      alignment: 'villainy',
      aspects: ['command'],
      rareBases: true,
      uncapLeaders: true,
      themes: { 'command|cunning|villainy': 'pilot' },
      singleton: false,
      copies: { [luke]: 3 },
    },
  );
});

test('a link to an ordinary cube is short, and does not end in a mark that chat apps cut off', () => {
  const everyNinth = cards.filter((_card, index) => index % 9 === 0).map((card) => card.id);
  for (let count = 150; count <= 200; count++) {
    const hash = cubeToHash(freshCube('Hero Cube', everyNinth.slice(0, count)));
    assert.ok(hash.length < 250, `${hash.length} characters`);
    assert.match(hash, /[A-Za-z0-9]$/);
  }
});

test('a link that lost its end is refused, instead of opening half a cube', () => {
  const cube = {
    ...freshCube(
      'Cut',
      idsWhere((card) => card.kind === 'main', 60),
    ),
  };
  const hash = cubeToHash(cube);
  for (let length = 0; length < hash.length - 2; length++) {
    assert.equal(cubeFromHash(hash.slice(0, length)), null);
  }
});

test('every card survives, and a link to all of them still fits in a chat message', () => {
  const hash = cubeToHash(
    freshCube(
      'All',
      cards.map((card) => card.id),
    ),
  );
  assert.equal(cubeFromHash(hash)!.cube.cards.length, cards.length);
  assert.ok(hash.length < 1900, `${hash.length} characters`);
});

test('a link carries the copies, unless the cube is singleton', () => {
  const ids = idsWhere((card) => card.row === 'command', 6);
  const copies = { [ids[0]]: 3, [ids[1]]: 3, [ids[4]]: 12 };
  const cube: Cube = { ...freshCube('Copies', ids), singleton: false, copies };
  assert.equal(sent(cube).singleton, false);
  assert.deepEqual(sent(cube).copies, copies);
  assert.deepEqual(sent({ ...cube, singleton: true }).copies, {});
  assert.equal(sent({ ...cube, copies: {} }).singleton, false);
});

test('damaged or hostile links are refused or cleaned', () => {
  const refused = [
    '',
    '#cube=',
    '#cube=%%%',
    '#cube=abc',
    '#c=',
    '#c=%%%',
    '#c=abc',
    `#c=${'_'.repeat(19_000)}`,
    `#c=${'A'.repeat(19_000)}`,
    linkWith({}),
    linkWith({ c: { SOR: 5 } }),
    linkWith({ c: { NOPE: 'IA' } }),
    linkWith({ c: { SOR: 'IA' }, m: { 3: { SOR: '%' } } }),
    `#cube=${'A'.repeat(30_000)}`,
  ];
  for (const hash of refused) {
    assert.equal(cubeFromHash(hash), null, hash.slice(0, 40));
  }

  const { cube } = cubeFromHash(
    linkWith({
      c: { SOR: 'IA' },
      n: { evil: 1 },
      g: { main: 1e300, leader: -5, other: 'x' },
      a: 'nope',
      p: ['x'],
      t: { x: 'y' },
      r: 'yes',
      m: { x: { SOR: 'IA' } },
    }),
  )!;
  assert.deepEqual(
    { ...cube, id: '' },
    {
      ...freshCube('Cube', ['luke-skywalker#faithful-friend']),
      id: '',
      goals: { leader: 0, main: 9999 },
      singleton: false,
    },
  );
});
