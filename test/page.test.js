// Checks that need no browser but catch what usually breaks when files move or ids change.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { cards, sets } from '../js/cards.js';
import { plainText, internalName } from '../scripts/update-cards.mjs';

const root = path.join(import.meta.dirname, '..'), read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('index.html'), scripts = fs.readdirSync(path.join(root, 'js')).map((f) => read(`js/${f}`)).join('\n');

test('every id the scripts look up is in the page or made by a script', () => {
  const made = new Set([...`${html}\n${scripts}`.matchAll(/\bid="([\w-]+)"/g)].map((m) => m[1]));
  for (const [, id] of scripts.matchAll(/\$\(['"]#([\w-]+)/g)) assert.ok(made.has(id), id);
});

test('every card picture comes from a source the page allows', () => {
  const allowed = /img-src 'self' ([^;"]+)/.exec(html)[1].split(' ');
  for (const p of cards.flatMap((c) => c.printings)) for (const url of [p.img, p.back]) if (url) assert.ok(allowed.includes(new URL(url).origin), url);
});

test('every card has what the page needs', () => {
  assert.ok(cards.length > 2000);
  assert.equal(new Set(cards.map((c) => c.id)).size, cards.length);
  for (const c of cards) assert.ok(c.title && c.rarity && Array.isArray(c.aspects) && Array.isArray(c.traits) && c.printings.length, c.id);
});

test('cards from sets that are not out yet are left out', () => {
  const today = new Date().toISOString().slice(0, 10), out = new Set(sets.map((s) => s.code));
  assert.ok(sets.every((s) => s.released <= today));
  assert.ok(cards.every((c) => c.printings.every((p) => out.has(p.set))));
});

test('card text loses its markup but keeps its meaning', () => {
  assert.equal(plainText('<p>Pay <i data-icon="cost_2"></i>: draw &amp; <b>win</b>.</p><p>Done</p>'), 'Pay 2 resources: draw & win.\nDone');
  assert.equal(internalName('Chirrut Îmwe', 'One With The Force'), 'chirrut-imwe#one-with-the-force');
});
