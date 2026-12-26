// Writing card lists: names, CSV, and JSON backups. Reading them is in read-list.ts.
import type { Card, Cube } from '../types.ts';
import { TYPES, cardsOf, code, sorter } from './cards.ts';
import { countOf } from './cube.ts';

type Cell = string | number | null;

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
interface Line {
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

function writeCsv(cube: Cube): string {
  const header = [...Object.keys(CSV_COLUMNS), 'Count'];
  const rows = linesOf(cube).map(({ card, count }) => {
    const cells = Object.values(CSV_COLUMNS).map((read) => read(card));
    return [...cells, count];
  });
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');
}

/** Everything but the id: a backup becomes a cube of its own when it is read again. */
const writeBackup = (cube: Cube) => JSON.stringify({ ...cube, id: undefined }, null, 2);

export type Format = 'txt' | 'csv' | 'json';
export const FORMATS: Record<Format, { label: string; write: (cube: Cube) => string }> = {
  txt: { label: 'Card list', write: writeText },
  csv: { label: 'Spreadsheet (CSV)', write: writeCsv },
  json: { label: 'Backup (JSON)', write: writeBackup },
};
