// How the list of cards is divided into pages. A leader is shown with both of its sides next to each other.
import type { Card } from '../types.ts';

/** Pair: only leaders, which get large tiles. Wide: only landscape cards. Mixed: a leader is as wide as two cards. */
export type Layout = 'mixed' | 'wide' | 'pair';

export function layoutOf(cards: Card[]): Layout {
  if (!cards.length) {
    return 'mixed';
  }
  if (cards.every((card) => card.type === 'leader')) {
    return 'pair';
  }
  const isBase = (card: Card) => card.kind === 'base' || card.kind === 'rareBase';
  return cards.every(isBase) ? 'wide' : 'mixed';
}

/** What fits on one page. */
export interface PageRoom {
  rows: number;
  columns: number;
  /** Whether a leader takes up two columns. */
  hasWideLeaders: boolean;
}

/**
 * The position of the first card of each page. The page's grid puts each card in the first row that has room for it, so
 * this does the same. There is always a first page.
 */
export function pageStarts(cards: Card[], { rows, columns, hasWideLeaders }: PageRoom): number[] {
  const starts = [0];
  let roomInRows: number[] = Array(rows).fill(columns);
  for (const [index, card] of cards.entries()) {
    const width = hasWideLeaders && card.type === 'leader' ? 2 : 1;
    let row = roomInRows.findIndex((room) => room >= width);
    if (row < 0) {
      starts.push(index);
      roomInRows = Array(rows).fill(columns);
      row = 0;
    }
    roomInRows[row] -= width;
  }

  return starts;
}

/** Which page a position is on. */
export const pageAt = (starts: number[], at: number): number =>
  Math.max(
    0,
    starts.findLastIndex((start) => start <= at),
  );
