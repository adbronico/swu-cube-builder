import { cards } from '../src/logic/cards.ts';
import type { Card } from '../src/types.ts';

/** Enough of a browser's storage for state/store.ts, which reads it as it loads. */
export function fakeStorage(saved?: unknown): void {
  const items = new Map(saved ? [['swu-cube-builder', JSON.stringify(saved)]] : []);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => items.set(key, value),
      removeItem: (key: string) => items.delete(key),
    },
  });
}

/** The ids of the first few cards that pass a test. */
export const idsWhere = (test: (card: Card) => boolean, count: number) =>
  cards
    .filter(test)
    .slice(0, count)
    .map((card) => card.id);
