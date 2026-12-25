// Checks on the card files, the script that writes them, and the built page.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { cardSets } from '../data/index.ts';
import { internalName, plainText } from '../scripts/update-cards.ts';
import { cards, sets } from '../src/logic/cards.ts';

const root = path.join(import.meta.dirname, '..');

test('every card file is in the index, and holds the cards first printed in its set', () => {
  const files = fs.readdirSync(path.join(root, 'data')).filter((name) => name.endsWith('.json'));
  assert.deepEqual(files.sort(), cardSets.map((s) => `${s.code.toLowerCase()}.json`).sort());
  for (const set of cardSets) assert.ok(set.cards.length && set.cards.every((c) => c.printings[0].set === set.code), set.code);
});

test('every card picture comes from a source the page allows', () => {
  const html = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8').replaceAll('&#39;', "'");
  const allowed = /img-src 'self' ([^;"]+)/.exec(html)![1].split(' ');
  for (const p of cards.flatMap((c) => c.printings)) for (const url of [p.img, p.back]) if (url) assert.ok(allowed.includes(new URL(url).origin), url);
});

test('every card has what the page needs', () => {
  assert.ok(cards.length > 2000);
  assert.equal(new Set(cards.map((c) => c.id)).size, cards.length);
  for (const c of cards) assert.ok(c.title && c.rarity && Array.isArray(c.aspects) && Array.isArray(c.traits) && c.printings.length, c.id);
});

test('cards from sets that are not out yet are left out', () => {
  const today = new Date().toISOString().slice(0, 10), out = new Set(sets.map((s) => s.code));
  assert.ok(sets.every((s) => s.released! <= today));
  assert.ok(cards.every((c) => c.printings.every((p) => out.has(p.set))));
});

test('card text loses its markup but keeps its meaning', () => {
  assert.equal(plainText('<p>Pay <i data-icon="cost_2"></i>: draw &amp; <b>win</b>.</p><p>Done</p>'), 'Pay 2 resources: draw & win.\nDone');
  assert.equal(internalName('Chirrut Îmwe', 'One With The Force'), 'chirrut-imwe#one-with-the-force');
});
