// Small helpers for text and objects.

export const cap = (text: string) => text.replace(/(^|[\s-])\w/g, (c) => c.toUpperCase());
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Lower case without accents, so that "Chirrut Imwe" finds "Chirrut Îmwe". */
export const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Text as the search compares it. Commas are left out, so that "Luke Skywalker Jedi Knight" finds that card. */
export const searchable = (text: string) => fold(text).replaceAll(',', '');

/** What a person typed in a search, as one phrase. A space at the end is ignored, so that the list does not change between two words. */
export const phraseOf = (text: string) => searchable(text).trim().replace(/\s+/g, ' ');

/** "a", "a and b", "a, b and c" */
export const listOf = (words: string[]) =>
  [words.slice(0, -1).join(', '), ...words.slice(-1)].filter(Boolean).join(' and ');

/** What a JSON text holds, or null if it is damaged. */
export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** A copy of an object without some of its keys. */
export function without<T>(object: Record<string, T>, keys: string[]): Record<string, T> {
  const drop = new Set(keys);
  return Object.fromEntries(Object.entries(object).filter(([key]) => !drop.has(key)));
}

/** Kept, because each word is looked for in every card. */
const patterns = new Map<string, RegExp>();

/** Finds a whole word, or its plural, unless "non-" is in front of it. Some cards have a hyphen that never breaks. */
function patternFor(word: string): RegExp {
  let pattern = patterns.get(word);
  if (!pattern) {
    const literal = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // characters with a meaning of their own
    pattern = new RegExp(`(?<![a-z]|non[-\u2011] ?)${literal}s?(?![a-z])`);
    patterns.set(word, pattern);
  }
  return pattern;
}

/** Whether a text in lower case has a word, or its plural. */
export const mentions = (text: string, word: string) => patternFor(word).test(text);
