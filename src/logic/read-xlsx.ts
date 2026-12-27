// Reading spreadsheets (.xlsx). Such a file is a zip archive with a few XML files, of which only the text is needed here.

import { DIRECTORY_END } from './zip.ts';

/** The rows of one sheet, as the text in their cells. */
export interface Sheet {
  name: string;
  rows: string[][];
}

const END_BYTES = 22;
const MAX_COMMENT_BYTES = 0xffff;
const DEFLATED = 8;
/** Far more than a card list needs. A damaged or hostile file could otherwise fill the memory. */
const MAX_FILE_BYTES = 50_000_000;
const MAX_SHEETS = 100;
const MAX_ROWS = 20_000;
const MAX_COLUMNS = 500;

/** Whether a file is a zip archive, which every .xlsx is. */
export const isZip = (bytes: Uint8Array) => bytes[0] === 0x50 && bytes[1] === 0x4b;

async function inflate(packed: Uint8Array<ArrayBuffer>): Promise<string> {
  const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    size += part.value.length;
    if (size > MAX_FILE_BYTES) {
      await reader.cancel();
      throw new Error('The file is too large');
    }
    text += decoder.decode(part.value, { stream: true });
  }
  return text + decoder.decode();
}

/** Finds the files in a zip archive. Gives a function that reads one of them, or gives '' if it is not there. */
function openZip(bytes: Uint8Array<ArrayBuffer>): (name: string) => Promise<string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - END_BYTES;
  const earliest = Math.max(0, end - MAX_COMMENT_BYTES);
  while (end >= earliest && view.getUint32(end, true) !== DIRECTORY_END) {
    end--;
  }
  if (end < earliest) {
    throw new Error('Not a zip archive');
  }

  // The list at the end of the archive says where each file is.
  const files = new Map<string, { method: number; size: number; start: number }>();
  const count = view.getUint16(end + 10, true);
  let entry = view.getUint32(end + 16, true);
  for (let index = 0; index < count; index++) {
    const nameLength = view.getUint16(entry + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(entry + 46, entry + 46 + nameLength));
    files.set(name, {
      method: view.getUint16(entry + 10, true),
      size: view.getUint32(entry + 20, true),
      start: view.getUint32(entry + 42, true),
    });
    entry += 46 + nameLength + view.getUint16(entry + 30, true) + view.getUint16(entry + 32, true);
  }

  return async (name) => {
    const file = files.get(name);
    if (!file) {
      return '';
    }
    const { start, size, method } = file;
    const data = start + 30 + view.getUint16(start + 26, true) + view.getUint16(start + 28, true);
    const packed = bytes.subarray(data, data + size);
    return method === DEFLATED ? inflate(packed) : new TextDecoder().decode(packed);
  };
}

// A map, because a plain object also has names of its own, such as "constructor".
const ENTITIES = new Map([
  ['lt', '<'],
  ['gt', '>'],
  ['quot', '"'],
  ['apos', "'"],
  ['amp', '&'],
]);
/** Replaces codes such as &amp; and &#233; with their characters. */
const decode = (text: string) =>
  text.replace(/&(?:#x([\da-f]{1,6})|#(\d{1,7})|(\w+));/gi, (whole, hex, decimal, name) => {
    if (name) {
      return ENTITIES.get(name) ?? whole;
    }
    const point = hex ? parseInt(hex, 16) : Number(decimal);
    return point <= 0x10ffff ? String.fromCodePoint(point) : whole;
  });
const attribute = (tag: string, name: string) =>
  decode(new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(tag)?.[1] ?? '');

/** Every element with a name, as its attributes and what is inside. Some programs put a prefix before each name. */
function* elements(xml: string, name: string): Generator<{ tag: string; inside: string }> {
  const pattern = new RegExp(
    `<(?:\\w+:)?${name}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${name}>)`,
    'g',
  );
  for (const [, tag = '', inside = ''] of xml.matchAll(pattern)) {
    yield { tag, inside };
  }
}
const textIn = (xml: string) =>
  [...elements(xml.replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, ''), 't')] // without pronunciation help
    .map(({ inside }) => decode(inside))
    .join('');

/** The position of a cell such as "AB12" in its row, counted from 0. */
function columnOf(reference: string): number {
  const letters = /^[A-Z]+/.exec(reference)?.[0] ?? '';
  return [...letters].reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0) - 1;
}

function rowsOf(xml: string, shared: string[]): string[][] {
  const rows: string[][] = [];
  for (const { inside } of elements(xml, 'row')) {
    if (rows.length >= MAX_ROWS) {
      break;
    }
    const cells: string[] = [];
    for (const cell of elements(inside, 'c')) {
      const place = attribute(cell.tag, 'r');
      const column = place ? columnOf(place) : cells.length;
      if (column < 0 || column >= MAX_COLUMNS) {
        continue;
      }
      const [value] = elements(cell.inside, 'v');
      const raw = value ? decode(value.inside) : textIn(cell.inside);
      cells[column] = (attribute(cell.tag, 't') === 's' ? (shared[Number(raw)] ?? '') : raw).trim();
    }
    rows.push(Array.from(cells, (cell) => cell ?? '')); // skipped cells are holes until here
  }
  return rows;
}

/** Reads all sheets of a spreadsheet. Throws an error if it is not one. */
export async function readXlsx(bytes: Uint8Array<ArrayBuffer>): Promise<Sheet[]> {
  const read = openZip(bytes);
  const workbook = await read('xl/workbook.xml');
  if (!workbook) {
    throw new Error('Not a spreadsheet');
  }
  const paths = new Map<string, string>();
  for (const { tag } of elements(await read('xl/_rels/workbook.xml.rels'), 'Relationship')) {
    const target = attribute(tag, 'Target');
    paths.set(attribute(tag, 'Id'), target.startsWith('/') ? target.slice(1) : `xl/${target}`);
  }
  const shared = [...elements(await read('xl/sharedStrings.xml'), 'si')].map(({ inside }) =>
    textIn(inside),
  );

  const sheets: Sheet[] = [];
  for (const { tag } of elements(workbook, 'sheet')) {
    if (sheets.length >= MAX_SHEETS) {
      break;
    }
    const xml = await read(paths.get(attribute(tag, 'r:id')) ?? '');
    sheets.push({ name: attribute(tag, 'name'), rows: rowsOf(xml, shared) });
  }
  return sheets;
}
