// Finding the cards in a table: a spreadsheet, a CSV file, or cells pasted from either.
import type { Aspect } from '../types.ts';
import { MAIN, SIDE, byId } from './cards.ts';
import { findCard, splitCode, type Hints } from './find-cards.ts';
import type { Sheet } from './read-xlsx.ts';
import { fold } from './text.ts';

/** One line of a list: the text that names a card, and how many of it there are. */
export interface Entry {
  text: string;
  count: number;
  hints: Hints;
}

type Rows = string[][];
type Field =
  'name' | 'subtitle' | 'code' | 'set' | 'number' | 'type' | 'arena' | 'cost' | 'aspects' | 'count';

/** What people call each column. */
const HEADINGS: Record<Field, RegExp> = {
  name: /^(card ?)?(name|title)s?$|^cards?$/,
  subtitle: /^(card )?sub ?(title|name)$/,
  code: /^(set ?|card ?)?code$|^(card ?)?id$/,
  set: /^set$|^expansion$/,
  number: /^(card |collector )?(number|no\.?|#)$/,
  type: /^(card )?type$/,
  arena: /^arena$/,
  cost: /^cost$/,
  aspects: /^(aspect|colou?r)s?$/,
  count: /^(count|qty|quantity|copies|amount)$/,
};
const FIELDS = Object.keys(HEADINGS) as Field[];
const fieldOf = (cell: string) => {
  const heading = fold(cell).trim();
  return FIELDS.find((field) => HEADINGS[field].test(heading));
};

/** Where one list is. Several can be next to each other, each with its own headings. */
type Columns = Partial<Record<Field, number>> & {
  /** Every column with aspects. Often only the first has a heading. */
  allAspects: number[];
};

const namesCards = ({ name, code, set, number }: Columns) =>
  name !== undefined || code !== undefined || (set !== undefined && number !== undefined);

/** The lists that start below this row, or none if it has no headings. */
function readHeadings(row: string[]): Columns[] {
  const lists: Columns[] = [];
  let list: Columns = { allAspects: [] };
  let known = 0;
  row.forEach((cell, column) => {
    const field = fieldOf(cell);
    if (!field) {
      return;
    }
    known++;
    if (list[field] !== undefined) {
      lists.push(list); // the same heading again starts the next list
      list = { allAspects: [] };
    }
    list[field] = column;
    if (field === 'aspects') {
      list.allAspects.push(column);
      for (let next = column + 1; next < row.length && !row[next]; next++) {
        list.allAspects.push(next);
      }
    }
  });
  lists.push(list);
  // One word on its own could be anything, unless it is all there is in the row.
  const isAlone = row.filter(Boolean).length === 1;
  return known > 1 || isAlone ? lists.filter(namesCards) : [];
}

/** Aspects by the first letters of their names, and by the letters for their colors. */
const COLOR_LETTERS: Record<string, Aspect> = {
  r: 'aggression',
  g: 'command',
  b: 'vigilance',
  y: 'cunning',
  w: 'heroism',
  k: 'villainy',
};
const COLOR_NAMES: Record<string, Aspect> = {
  red: 'aggression',
  green: 'command',
  blue: 'vigilance',
  yellow: 'cunning',
  white: 'heroism',
  black: 'villainy',
};
const ASPECTS: Aspect[] = [...MAIN, ...SIDE];

function aspectsIn(text: string): Aspect[] {
  const words = fold(text).split(/[^a-z]+/);
  const found = words.map(
    (word) => ASPECTS.find((aspect) => aspect === word) ?? COLOR_NAMES[word] ?? COLOR_LETTERS[word],
  );
  return [...new Set(found.filter((aspect) => aspect !== undefined))];
}

function hintsFrom(type: string, arena: string, cost: string, aspects: string): Hints {
  const words = fold(`${type} ${arena}`);
  const hints: Hints = {};
  const named = (['leader', 'base', 'event', 'upgrade', 'unit'] as const).find((name) =>
    words.includes(name),
  );
  if (named) {
    hints.type = named;
  }
  const place = (['ground', 'space'] as const).find((name) => words.includes(name));
  if (place) {
    hints.arena = place;
  }
  if (/^\d+(\.0+)?$/.test(cost)) {
    hints.cost = Number(cost);
  }
  const found = aspectsIn(aspects);
  if (found.length) {
    hints.aspects = found;
  }
  return hints;
}

/** A count such as "3", "3x" or "3.0". Anything else counts as one card. */
const countIn = (text: string) =>
  Math.max(1, Math.round(Number(/^\d+(\.\d+)?/.exec(text)?.[0]) || 1));
const isTotal = (text: string) => /^(sub ?|grand ?)?totals?\b[:\s\d]*$/i.test(text);

function readRow(row: string[], columns: Columns): Entry | null {
  const cell = (field: Field) => row[columns[field] ?? -1] ?? '';
  const setCode = cell('set') && cell('number') ? `${cell('set')}_${cell('number')}` : '';
  const code = cell('code') || setCode;
  const name = [cell('name'), cell('subtitle')].filter(Boolean).join(' | ');
  // Other sites have codes of their own, which only help if there is no name.
  const isKnownCode = byId.has(code) || splitCode(code).hasCode;
  const text = isKnownCode && name && !byId.has(code) ? `${name} (${code})` : name || code;
  if (!text || isTotal(text)) {
    return null;
  }
  const aspects = columns.allAspects.map((column) => row[column] ?? '').join(' ');
  return {
    text,
    count: countIn(cell('count')),
    hints: hintsFrom(cell('type'), cell('arena'), cell('cost'), aspects),
  };
}

/** Reads a table with headings. Its lists are read one after the other. */
function readWithHeadings(rows: Rows): Entry[] {
  const lists: { columns: Columns; entries: Entry[] }[] = [];
  let open: typeof lists = [];
  for (const row of rows) {
    const headings = readHeadings(row);
    if (headings.length) {
      open = headings.map((columns) => ({ columns, entries: [] }));
      lists.push(...open);
      continue;
    }
    for (const { columns, entries } of open) {
      const entry = readRow(row, columns);
      if (entry) {
        entries.push(entry);
      }
    }
  }
  return lists.flatMap(({ entries }) => entries);
}

/** Without headings, a column has cards if at least half of its cells name one. Aspects are names of events too. */
function readWithoutHeadings(rows: Rows): Entry[] {
  const width = Math.max(0, ...rows.map((row) => row.length));
  const lists = Array.from({ length: width }, (_, column) => {
    const cells = rows.map((row) => row[column] ?? '').filter((text) => /[a-z]{2}/i.test(text));
    const found = new Set(cells.filter((text) => findIn(text)));
    const isAspects = [...found].every((text) => aspectsIn(text).length > 0);
    return !isAspects && found.size * 2 >= new Set(cells).size ? cells : [];
  });
  return lists.flat().map((text) => ({ text, count: 1, hints: {} }));
}
/** Whether a cell names a card, though maybe one with several versions. */
const findIn = (text: string) => {
  const { card, isLikely, suggestions } = findCard(text);
  return card !== null || isLikely || suggestions.some(({ title }) => fold(title) === fold(text));
};

/** The cards in a table. */
export function readTable(rows: Rows): Entry[] {
  const hasHeadings = rows.some((row) => readHeadings(row).length > 0);
  return hasHeadings ? readWithHeadings(rows) : readWithoutHeadings(rows);
}

/** The cards in a workbook. A sheet that mostly repeats another, such as an older version, is skipped. */
export function readSheets(sheets: Sheet[]): Entry[] {
  const idsIn = (entries: Entry[]) =>
    new Set(entries.flatMap(({ text, hints }) => findCard(text, hints).card?.id ?? []));
  const lists = sheets
    .map(({ rows }) => readTable(rows))
    .map((entries) => ({ entries, ids: idsIn(entries) }))
    .filter(({ ids }) => ids.size);

  const known = new Set<string>();
  const kept: Entry[] = [];
  for (const { entries, ids } of lists) {
    const repeated = [...ids].filter((id) => known.has(id)).length;
    if (repeated * 2 <= ids.size) {
      kept.push(...entries);
      ids.forEach((id) => known.add(id));
    }
  }
  return kept;
}

/** Splits CSV or tab-separated text into cells. Quotes keep a comma or a line break inside a cell. */
function split(text: string, separator: string): Rows {
  const rows: Rows = [[]];
  let cell = '';
  let isQuoted = false;
  const endCell = () => {
    rows.at(-1)!.push(cell.trim());
    cell = '';
  };
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (isQuoted) {
      if (char !== '"') {
        cell += char;
      } else if (text[index + 1] === '"') {
        cell += '"';
        index++;
      } else {
        isQuoted = false;
      }
    } else if (char === '"' && !cell.trim()) {
      isQuoted = true;
    } else if (char === separator) {
      endCell();
    } else if (char === '\n') {
      endCell();
      rows.push([]);
    } else {
      cell += char;
    }
  }
  endCell();
  return rows;
}

/** The table that a text holds, or null if it is an ordinary list. Names have commas, so those alone say nothing. */
export function tableIn(text: string): Rows | null {
  if (text.includes('\t')) {
    return split(text, '\t');
  }
  for (const separator of [',', ';']) {
    const rows = split(text, separator);
    if (rows.some((row) => row.length > 1 && readHeadings(row).length > 0)) {
      return rows;
    }
  }
  return null;
}
