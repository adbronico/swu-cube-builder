// Dividing the list of cards into pages.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cards } from '../src/logic/cards.ts';
import { layoutOf, pageAt, pageStarts } from '../src/logic/pages.ts';

const leaders = cards.filter((card) => card.type === 'leader');
const units = cards.filter((card) => card.type === 'unit');
const ROOM = { rows: 3, columns: 5, hasWideLeaders: true };

test('a page never has more cards than fit in the window, and no card is skipped', () => {
  const list = [...leaders.slice(0, 7), ...units.slice(0, 40)];
  // Six leaders fill three rows, except for the last column. The seventh leader starts the next page.
  // It takes two of the fifteen columns there, so thirteen units follow it.
  assert.deepEqual(pageStarts(list, ROOM), [0, 6, 20, 35]);
});

test('cards fill the gaps that leaders leave', () => {
  const list = [...leaders.slice(0, 6), ...units.slice(0, 4)];
  assert.deepEqual(pageStarts(list, ROOM), [0, 9]);
});

test('an empty list has one page, and every position is on the page that shows it', () => {
  assert.deepEqual(pageStarts([], ROOM), [0]);
  assert.equal(pageAt([0], 0), 0);
  assert.deepEqual(
    [0, 5, 6, 19, 20].map((at) => pageAt([0, 6, 20], at)),
    [0, 0, 1, 1, 2],
  );
});

test('a list of only leaders gets larger tiles', () => {
  assert.equal(layoutOf(leaders), 'pair');
  assert.equal(layoutOf([...leaders, ...units]), 'mixed');
  assert.equal(layoutOf(cards.filter((card) => card.type === 'base')), 'wide');
});
