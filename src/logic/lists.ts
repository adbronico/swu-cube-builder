// Writing card lists: names, CSV, and JSON backups. Reading them is in read-list.ts.
import type { Card, CountedCard, Cube } from '../types.ts';
import { TYPES, code, sorter } from './cards.ts';
import { factsOf } from './cube-facts.ts';
import { cardsIn, countOf } from './cube.ts';
import { kyberCubeTable } from './kybercube.ts';
import { writeXlsx } from './xlsx-writer.ts';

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

/** The cube's cards by type, then by aspect. */
function linesOf(cube: Cube): CountedCard[] {
  const byAspect = sorter('aspect');
  const inOrder = cardsIn(cube).sort(
    (a, b) => TYPES.indexOf(a.type) - TYPES.indexOf(b.type) || byAspect(a, b),
  );
  return inOrder.map((card) => ({ card, count: countOf(cube, card.id) }));
}

function writeText(cube: Cube): string {
  const write = ({ card, count }: CountedCard) => {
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
  /** Whether it has the cards that come with leaders. */
  hasPackages?: boolean;
}
export const FORMATS = {
  txt: { label: 'Card list', write: writeText, extension: 'txt' },
  xlsx: {
    label: 'Excel (XLSX)',
    write: writeWorkbook,
    extension: 'xlsx',
    hasPackages: true,
    hint: 'A row for each card, and a second sheet with the targets and packs. Download it to open it.',
  },
  csv: { label: 'Spreadsheet (CSV)', write: writeCsv, extension: 'csv' },
  kybercube: {
    label: 'KyberCube (CSV)',
    write: writeKyberCube,
    extension: 'kybercube.csv',
    hint: 'Download this file, then import it as a CSV while you edit a cube on kybercube.com.',
  },
  json: { label: 'Backup (JSON)', write: writeBackup, extension: 'json', hasPackages: true },
} satisfies Record<string, ExportFormat>;
export type Format = keyof typeof FORMATS;
