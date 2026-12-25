import { cards } from '../js/cards.js';

/** Enough of a browser's storage for store.js, which reads it as it loads. */
export function fakeStorage(saved) {
  const items = new Map(saved ? [['swu-cube-builder', JSON.stringify(saved)]] : []);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => items.get(k) ?? null, setItem: (k, v) => items.set(k, v) } });
}
export const idsWhere = (test, n) => cards.filter(test).slice(0, n).map((c) => c.id);
