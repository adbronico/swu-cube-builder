// Checks on the card files, the script that writes them, and the built page.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { cardSets } from '../data/index.ts';
import { internalName, plainText } from '../scripts/update-cards.ts';
import { cards } from '../src/logic/cards.ts';

const PROJECT = path.join(import.meta.dirname, '..');

test('every card file is in the index, and holds the cards first printed in its set', () => {
  const files = fs.readdirSync(path.join(PROJECT, 'data')).filter((name) => name.endsWith('.json'));
  const expected = cardSets.map((set) => `${set.code.toLowerCase()}.json`);
  assert.deepEqual(files.sort(), expected.sort());
  for (const set of cardSets) {
    assert.ok(set.cards.length > 0, set.code);
    assert.ok(
      set.cards.every((card) => card.printings[0].set === set.code),
      set.code,
    );
  }
  assert.ok(cards.length > 2000);
  assert.equal(new Set(cards.map((card) => card.id)).size, cards.length); // cubes store ids
});

test('every card picture comes from a source the page allows', () => {
  const html = fs
    .readFileSync(path.join(PROJECT, 'dist/index.html'), 'utf8')
    .replaceAll('&#39;', "'");
  const allowed = /img-src 'self' ([^;"]+)/.exec(html)![1].split(' ');
  const pictures = cards.flatMap((card) => card.printings).flatMap(({ img, back }) => [img, back]);
  for (const url of pictures.filter((picture) => typeof picture === 'string')) {
    assert.ok(allowed.includes(new URL(url).origin), url);
  }
});

test('card text loses its markup but keeps its meaning', () => {
  const html = '<p>Pay <i data-icon="cost_2"></i>: draw &amp; <b>win</b>.</p><p>Done</p>';
  assert.equal(plainText(html), 'Pay 2 resources: draw & win.\nDone');
  const id = internalName('Chirrut Îmwe', 'One With The Force');
  assert.equal(id, 'chirrut-imwe#one-with-the-force');
});
