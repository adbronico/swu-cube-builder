// Small helpers for text and objects.

export const cap = (text: string) => text.replace(/(^|[\s-])\w/g, (c) => c.toUpperCase());
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Lower case without accents, so that "Chirrut Imwe" finds "Chirrut Îmwe". */
export const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** "a", "a and b", "a, b and c" */
export const listOf = (words: string[]) => words.join(', ').replace(/, ([^,]*)$/, ' and $1');

/** A copy of an object without some of its keys. */
export function without<T>(object: Record<string, T>, keys: string[]): Record<string, T> {
  const drop = new Set(keys);
  return Object.fromEntries(Object.entries(object).filter(([key]) => !drop.has(key)));
}
