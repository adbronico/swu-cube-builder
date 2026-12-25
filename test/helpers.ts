import { cards } from '../src/logic/cards.ts';
import type { Card } from '../src/types.ts';

/** Enough of a browser's storage for store.js, which reads it as it loads. */
export function fakeStorage(saved?: unknown) {
  const items = new Map(saved ? [['swu-cube-builder', JSON.stringify(saved)]] : []);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => items.set(k, v), removeItem: (k: string) => items.delete(k) } });
}
export const idsWhere = (test: (card: Card) => boolean, n: number) => cards.filter(test).slice(0, n).map((c) => c.id);
