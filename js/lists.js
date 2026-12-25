// Reading and writing card lists: names, set codes, CSV, and JSON backups.
import { TYPES, byCode, byId, cards, cardsOf, code, sorter } from './cards.js';
import { clean, newId } from './merge.js';
import { fold } from './util.js';

// ---------- writing ----------
const csvCell = (value) => (/[",\n]/.test(value ?? '') ? `"${value.replaceAll('"', '""')}"` : String(value ?? ''));
const CSV_COLUMNS = {
  Code: (c) => code(c.printing), Title: (c) => c.title, Subtitle: (c) => c.subtitle, Type: (c) => c.type, Cost: (c) => c.cost, Power: (c) => c.power, HP: (c) => c.hp, Arena: (c) => c.arena,
  Aspects: (c) => c.aspects.join('; '), Traits: (c) => c.traits.join('; '), Keywords: (c) => c.keywords.join('; '), Rarity: (c) => c.rarity,
};
const inListOrder = (cube) => cardsOf(cube.cards).sort((a, b) => TYPES.indexOf(a.type) - TYPES.indexOf(b.type) || sorter('aspect')(a, b));

export const FORMATS = {
  txt: { label: 'Card list', write: (cube) => inListOrder(cube).map((c) => `1 ${c.title}${c.subtitle ? ` | ${c.subtitle}` : ''}`).join('\n') },
  csv: {
    label: 'Spreadsheet (CSV)',
    write: (cube) => [Object.keys(CSV_COLUMNS), ...inListOrder(cube).map((c) => Object.values(CSV_COLUMNS).map((read) => read(c)))]
      .map((row) => row.map(csvCell).join(',')).join('\n'),
  },
  json: { label: 'Backup (JSON)', write: (cube) => JSON.stringify({ ...cube, id: undefined }, null, 2) },
};

// ---------- reading ----------
const squash = (text) => fold(text).replace(/[^a-z0-9]/g, '');
const byFullName = new Map(cards.map((c) => [squash(c.title + c.subtitle), [c]]));
const byTitle = new Map();
for (const c of cards) byTitle.set(squash(c.title), [...(byTitle.get(squash(c.title)) ?? []), c]);
const named = (text) => byFullName.get(squash(text)) ?? byTitle.get(squash(text));

const parseObject = (text) => {
  try { const value = JSON.parse(text); return value !== null && typeof value === 'object' ? value : null; } catch { return null; }
};
const isTextList = (value) => Array.isArray(value) && value.every((x) => typeof x === 'string');

/** The cards named in a JSON file: a list, one of this page's backups, or a deck where each card is an object with an id. */
function idsIn(json) {
  if (isTextList(json)) return json;
  // A backup's other lists are not cards, even though four events share their names with its aspects.
  if (isTextList(json.cards)) return json.cards;
  return [...(typeof json.id === 'string' ? [json.id] : []), ...Object.values(json).filter((x) => x !== null && typeof x === 'object').flatMap(idsIn)];
}

/** The cards a line may mean: by id, by set code anywhere in the line, or by name, with or without a count in front. */
function find(line) {
  if (byId.has(line)) return [byId.get(line)];
  const [, set, number] = /\b([A-Z]{2,3}\d{0,2})[_ -](\d{1,3})\b/i.exec(line) ?? [];
  const printed = set && byCode.get(code({ set: set.toUpperCase(), number }));
  return printed ? [printed] : named(line) ?? named(line.replace(/^\d+\s*x?\s+/i, '')) ?? [];
}

/** Reads a list with one card per line, or JSON. Gives a cube of the cards found, and the lines that were not. */
export function readList(text) {
  const json = parseObject(text), found = [], missed = [];
  for (const line of (json ? idsIn(json) : text.split('\n')).map((x) => x.trim()).filter(Boolean)) {
    const matches = find(line);
    if (matches.length === 1) found.push(matches[0].id); else missed.push({ line, versions: matches.length });
  }
  const { cubes: [cube] } = clean({ cubes: [{ ...json, id: newId(), name: json?.name ?? json?.metadata?.name ?? 'Imported cube', cards: found }] });
  return { cube, missed };
}
