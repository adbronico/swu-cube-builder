// Reading and writing card lists: names, set codes, CSV, and JSON backups.
import type { Card, Cube } from '../types.ts';
import { TYPES, byCode, byId, cards, cardsOf, code, sorter } from './cards.ts';
import { countOf } from './cube.ts';
import { clean, newId } from './merge.ts';
import { fold } from './text.ts';

// ---------- writing ----------
type Cell = string | number | null;
function csvCell(value: Cell): string {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
const CSV_COLUMNS: Record<string, (card: Card) => Cell> = {
  Code: (c) => code(c.printing), Title: (c) => c.title, Subtitle: (c) => c.subtitle, Type: (c) => c.type, Cost: (c) => c.cost, Power: (c) => c.power, HP: (c) => c.hp, Arena: (c) => c.arena,
  Aspects: (c) => c.aspects.join('; '), Traits: (c) => c.traits.join('; '), Keywords: (c) => c.keywords.join('; '), Rarity: (c) => c.rarity,
};
type Line = [card: Card, count: number];
const inListOrder = (cube: Cube) => cardsOf(cube.cards).sort((a, b) => TYPES.indexOf(a.type) - TYPES.indexOf(b.type) || sorter('aspect')(a, b)).map((c): Line => [c, countOf(cube, c.id)]);

export type Format = 'txt' | 'csv' | 'json';
export const FORMATS: Record<Format, { label: string; write: (cube: Cube) => string }> = {
  txt: { label: 'Card list', write: (cube) => inListOrder(cube).map(([c, n]) => `${n} ${c.title}${c.subtitle ? ` | ${c.subtitle}` : ''}`).join('\n') },
  csv: {
    label: 'Spreadsheet (CSV)',
    write: (cube) => [[...Object.keys(CSV_COLUMNS), 'Count'], ...inListOrder(cube).map(([c, n]) => [...Object.values(CSV_COLUMNS).map((read) => read(c)), n])]
      .map((row) => row.map(csvCell).join(',')).join('\n'),
  },
  json: { label: 'Backup (JSON)', write: (cube) => JSON.stringify({ ...cube, id: undefined }, null, 2) },
};

// ---------- reading ----------
const squash = (text: string) => fold(text).replace(/[^a-z0-9]/g, '');
const byFullName = new Map(cards.map((c) => [squash(c.title + c.subtitle), [c]]));
const byTitle = new Map<string, Card[]>();
for (const c of cards) byTitle.set(squash(c.title), [...(byTitle.get(squash(c.title)) ?? []), c]);
const named = (text: string) => byFullName.get(squash(text)) ?? byTitle.get(squash(text));

type Json = Record<string, unknown>;
const parseObject = (text: string): Json | null => {
  try { const value: unknown = JSON.parse(text); return value !== null && typeof value === 'object' ? value as Json : null; } catch { return null; }
};
const isTextList = (value: unknown): value is string[] => Array.isArray(value) && value.every((x) => typeof x === 'string');

/** A line of a list, and how many of its card there are. */
type Entry = [line: string, count: number];
const once = (line: string): Entry => [line, 1];

/** The cards named in a JSON file: a list, one of this page's backups, or a deck where each card is an object with an id. */
function entriesIn(json: Json): Entry[] {
  if (isTextList(json)) return json.map(once);
  // A backup's other lists are not cards, even though four events share their names with its aspects.
  if (isTextList(json.cards)) {
    const { copies } = json as { copies?: Json };
    return json.cards.map((id) => [id, Number(copies?.[id]) || 1]);
  }
  return [...(typeof json.id === 'string' ? [[json.id, Number(json.count) || 1] satisfies Entry] : []), ...Object.values(json).filter((x): x is Json => x !== null && typeof x === 'object').flatMap(entriesIn)];
}

/** Splits "3 Vanquish" or "3x Vanquish" into its count and the rest. */
function withoutCount(line: string): Entry {
  const [, n, rest] = /^(\d+)\s*x?\s+(.+)$/i.exec(line) ?? [];
  return rest && !named(line) ? [rest, Math.max(1, Number(n))] : once(line);
}

/** The cards a line may mean: by id, by set code anywhere in the line, or by name. */
function find(line: string): Card[] {
  const exact = byId.get(line);
  if (exact) return [exact];
  const [, set, number] = /\b([A-Z]{2,3}\d{0,2})[_ -](\d{1,3})\b/i.exec(line) ?? [];
  const printed = set && byCode.get(code({ set: set.toUpperCase(), number }));
  return printed ? [printed] : named(line) ?? [];
}

/** A line that did not name exactly one card, and how many it could mean. */
export interface Missed { line: string; versions: number }

/** Reads a list with one card per line, or JSON. Gives a cube of the cards found, which is only singleton if it has one of each, and the lines that were not. */
export function readList(text: string): { cube: Cube; missed: Missed[] } {
  const json = parseObject(text), found = new Map<string, number>(), missed: Missed[] = [];
  const entries = json ? entriesIn(json) : text.split('\n').map((line) => withoutCount(line.trim()));
  for (const [line, count] of entries.filter(([name]) => name.trim())) {
    const matches = find(line.trim()), id = matches[0]?.id;
    if (matches.length === 1) found.set(id, (found.get(id) ?? 0) + count); else missed.push({ line, versions: matches.length });
  }
  const { name } = (json?.metadata ?? {}) as Json;
  const singleton = json?.singleton ?? [...found.values()].every((n) => n === 1);
  const { cubes: [cube] } = clean({ cubes: [{ ...json, singleton, copies: Object.fromEntries(found), id: newId(), name: json?.name ?? name ?? 'Imported cube', cards: [...found.keys()] }] });
  return { cube, missed };
}
