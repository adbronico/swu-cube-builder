// Reading and writing card lists: names, set codes, CSV, and JSON backups.
import type { Card, Cube } from '../types.ts';
import { TYPES, byCode, byId, cards, cardsOf, code, sorter } from './cards.ts';
import { factsOf } from './cube-facts.ts';
import { countOf } from './cube.ts';
import { kyberCubeTable } from './kybercube.ts';
import { clean, newId } from './merge.ts';
import { STANDARD_DRAFT } from './targets.ts';
import { fold } from './text.ts';
import { writeXlsx } from './xlsx-writer.ts';

// ---------- writing ----------
export type Cell = string | number | null;

function csvCell(value: Cell): string {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

const CSV_COLUMNS: Record<string, (card: Card) => Cell> = {
  Code: (card) => code(card.printing),
  Title: (card) => card.title,
  Subtitle: (card) => card.subtitle,
  Type: (card) => card.type,
  Cost: (card) => card.cost,
  Power: (card) => card.power,
  HP: (card) => card.hp,
  Arena: (card) => card.arena,
  Aspects: (card) => card.aspects.join('; '),
  Traits: (card) => card.traits.join('; '),
  Keywords: (card) => card.keywords.join('; '),
  Rarity: (card) => card.rarity,
};
export interface Line {
  card: Card;
  count: number;
}

/** The cube's cards by type, then by aspect. */
function linesOf(cube: Cube): Line[] {
  const byAspect = sorter('aspect');
  const inOrder = cardsOf(cube.cards).sort(
    (a, b) => TYPES.indexOf(a.type) - TYPES.indexOf(b.type) || byAspect(a, b),
  );
  return inOrder.map((card) => ({ card, count: countOf(cube, card.id) }));
}

function writeText(cube: Cube): string {
  const write = ({ card, count }: Line) => {
    const subtitle = card.subtitle ? ` | ${card.subtitle}` : '';
    return `${count} ${card.title}${subtitle}`;
  };
  return linesOf(cube).map(write).join('\n');
}

/** A header, then a row for each card. */
function tableOf(cube: Cube): Cell[][] {
  const header = [...Object.keys(CSV_COLUMNS), 'Count'];
  const rows = linesOf(cube).map(({ card, count }) => {
    const cells = Object.values(CSV_COLUMNS).map((read) => read(card));
    return [...cells, count];
  });
  return [header, ...rows];
}

const toCsv = (rows: Cell[][]) => rows.map((row) => row.map(csvCell).join(',')).join('\n');
const writeCsv = (cube: Cube) => toCsv(tableOf(cube));
const writeKyberCube = (cube: Cube) => toCsv(kyberCubeTable(linesOf(cube)));
const writeWorkbook = (cube: Cube) =>
  writeXlsx([
    { name: 'Cards', rows: tableOf(cube) },
    { name: 'Cube', rows: factsOf(cube) },
  ]);

/** Everything but the id: a backup becomes a cube of its own when it is read again. */
const writeBackup = (cube: Cube) => JSON.stringify({ ...cube, id: undefined }, null, 2);

export interface ExportFormat {
  label: string;
  /** Text can also be copied. Anything else can only be downloaded. */
  write: (cube: Cube) => string | Uint8Array<ArrayBuffer>;
  extension: string;
  /** What to know before using it. */
  hint?: string;
}
export const FORMATS = {
  txt: { label: 'Card list', write: writeText, extension: 'txt' },
  xlsx: {
    label: 'Excel (XLSX)',
    write: writeWorkbook,
    extension: 'xlsx',
    hint: 'A row for each card, and a second sheet with the targets and packs. Download it to open it.',
  },
  csv: { label: 'Spreadsheet (CSV)', write: writeCsv, extension: 'csv' },
  kybercube: {
    label: 'KyberCube (CSV)',
    write: writeKyberCube,
    extension: 'kybercube.csv',
    hint: 'Download this file, then import it as a CSV while you edit a cube on kybercube.com.',
  },
  json: { label: 'Backup (JSON)', write: writeBackup, extension: 'json' },
} satisfies Record<string, ExportFormat>;
export type Format = keyof typeof FORMATS;

// ---------- reading ----------
/** Only letters and digits, so that spaces, commas and accents make no difference. */
const squash = (text: string) => fold(text).replace(/[^a-z0-9]/g, '');
const byFullName = new Map(cards.map((card) => [squash(card.title + card.subtitle), [card]]));
/** Several cards can share a title, and then only differ in their subtitle. */
const byTitle = Map.groupBy(cards, (card) => squash(card.title));
const named = (text: string) => byFullName.get(squash(text)) ?? byTitle.get(squash(text));

type Json = Record<string, unknown>;
/** The object or list that a JSON text holds, or null if it is something else. */
const parseObject = (text: string): Json | null => {
  try {
    const value: unknown = JSON.parse(text);
    return value !== null && typeof value === 'object' ? (value as Json) : null;
  } catch {
    return null;
  }
};

const isTextList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

/** A line of a list, and how many of its card there are. */
type Entry = [line: string, count: number];
const once = (line: string): Entry => [line, 1];

/** The cards named in a JSON file: a list, one of this page's backups, or a deck where each card is an object with an id. */
function entriesIn(json: Json): Entry[] {
  if (isTextList(json)) {
    return json.map(once);
  }
  // A backup's other lists are not cards, even though four events share their names with its aspects.
  if (isTextList(json.cards)) {
    const { copies } = json as { copies?: Json };
    return json.cards.map((id) => [id, Number(copies?.[id]) || 1]);
  }

  const own: Entry[] = typeof json.id === 'string' ? [[json.id, Number(json.count) || 1]] : [];
  const inside = Object.values(json)
    .filter((value): value is Json => value !== null && typeof value === 'object')
    .flatMap(entriesIn);
  return [...own, ...inside];
}

/** Splits "3 Vanquish" or "3x Vanquish" into its count and the rest. */
function withoutCount(line: string): Entry {
  const [, count, rest] = /^(\d+)\s*x?\s+(.+)$/i.exec(line) ?? [];
  const isName = named(line) !== undefined; // of a card whose name starts with a number
  return rest && !isName ? [rest, Math.max(1, Number(count))] : once(line);
}

/** The cards a line may mean: by id, by set code anywhere in the line, or by name. */
function find(line: string): Card[] {
  const exact = byId.get(line);
  if (exact) {
    return [exact];
  }
  const [, set, number] = /\b([A-Z]{2,3}\d{0,2})[_ -](\d{1,3})\b/i.exec(line) ?? [];
  const printed = set && byCode.get(code({ set: set.toUpperCase(), number }));
  return printed ? [printed] : (named(line) ?? []);
}

/** A line that did not name exactly one card, and how many it could mean. */
export interface Missed {
  line: string;
  versions: number;
}

/**
 * Reads a list with one card per line, or JSON. Gives a cube of the cards found, and the lines that were not. Unless the
 * list says so itself, the cube is singleton if it has one of each card.
 */
export function readList(text: string): { cube: Cube; missed: Missed[] } {
  const json = parseObject(text);
  const found = new Map<string, number>();
  const missed: Missed[] = [];
  const entries = json
    ? entriesIn(json)
    : text.split('\n').map((line) => withoutCount(line.trim()));

  for (const [entry, count] of entries) {
    const line = entry.trim();
    if (!line) {
      continue;
    }
    const matches = find(line);
    const id = matches[0]?.id;
    if (matches.length === 1) {
      found.set(id, (found.get(id) ?? 0) + count);
    } else {
      missed.push({ line, versions: matches.length });
    }
  }

  const metadata = (json?.metadata ?? {}) as Json; // where some deck builders put the name
  const hasOneOfEach = [...found.values()].every((count) => count === 1);
  const unchecked = {
    ...json,
    id: newId(),
    name: json?.name ?? metadata.name ?? 'Imported cube',
    cards: [...found.keys()],
    copies: Object.fromEntries(found),
    singleton: json?.singleton ?? hasOneOfEach,
    // A backup without packs is from before they could be chosen. Any other list starts like a new cube.
    draft: json?.draft ?? (json?.goals ? undefined : STANDARD_DRAFT),
  };
  const [cube] = clean({ cubes: [unchecked] }).cubes;
  return { cube, missed };
}
