// Small helpers with no knowledge of cards or cubes.

export const $ = (selector) => document.querySelector(selector);
export const $$ = (selector) => [...document.querySelectorAll(selector)];

/** Makes text safe to put in HTML. Everything a person or a share link can set must go through this. */
export const esc = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const cap = (text) => text.replace(/(^|[\s-])\w/g, (c) => c.toUpperCase());
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Lower case without accents, so that "Chirrut Imwe" finds "Chirrut Îmwe". */
export const fold = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** A copy of an object without some of its keys. */
export function without(object, keys) {
  const drop = new Set(keys);
  return Object.fromEntries(Object.entries(object).filter(([key]) => !drop.has(key)));
}

/** "a", "a and b", "a, b and c" */
export const listOf = (words) => words.join(', ').replace(/, ([^,]*)$/, ' and $1');

/** An aspect's symbol: a colored dot on the PC layout, the official icon on the phone layout. */
export const dot = (aspect) => `<i class="dot ${aspect}"></i>`;

export const pressed = (element, on) => element.setAttribute('aria-pressed', on);
