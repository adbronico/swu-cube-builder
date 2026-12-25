// The card list, with the facts about each card that the rest of the page needs.
import data from '../data/cards.js';
import { fold } from './util.js';

export const MAIN = ['vigilance', 'command', 'aggression', 'cunning'];
export const SIDE = ['heroism', 'villainy'];
export const RARITIES = ['common', 'uncommon', 'rare', 'legendary', 'special'];
export const TYPES = ['leader', 'base', 'unit', 'event', 'upgrade'];

// Cards that remove an enemy unit, judged from their rules text. An estimate: it can be corrected on each card.
const REMOVAL = [
  /(?<!when |was |is |be )\bdefeat (?:a|an|another|up to \w+|all|each|that|target|any number of)\b(?! (?:friendly|upgrade|resource|\w+ token))(?:(?!friendly|upgrade)[^.\n]){0,70}?\bunits?\b/i,
  /\bdeals? (?:[2-9]|\d\d|X|damage equal)\b(?:(?!friendly|to (?:a|your|their|the|that|each|an opponent's) base)[^.\n]){0,80}?\bto (?:a|an|another|each|up to \w+|any number of|that|the)\b(?:(?!friendly|base)[^.\n]){0,50}?\bunits?\b/i,
  /\bdeal damage to (?:a|an) (?:(?!friendly|base)[^.\n]){0,30}?\bunit equal\b/i,
  /damage divided/i,
  /[-−–]\d\/[-−–][1-9]/,
  /\breturn (?:a|an|another|up to \w+|each|that)\b(?:(?!friendly|from|discard|upgrade)[^.\n]){0,60}?\bunits?\b(?:(?!from)[^.\n]){0,40}?\bto (?:its|their) owner'?s'? hand/i,
  /\btake control of (?:a|an|that|each) (?:(?!upgrade)[^.\n]){0,40}?\bunit/i,
];
const withoutReminders = (text) => text.replace(/\([^)]*\)/g, '');

// Sets that are not out yet are hidden, and appear by themselves once their release date passes.
const now = new Date();
const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
export const sets = data.sets.filter((s) => s.released && s.released <= today);
export const setOrder = Object.fromEntries(sets.map((s, i) => [s.code, i]));
export const updated = data.updated;

function describe(card, printings) {
  const mains = MAIN.filter((a) => card.aspects.includes(a));
  const sides = SIDE.filter((a) => card.aspects.includes(a));
    // Bases are a pool that everyone can use. Rare ones can be drafted from the packs instead, if the cube says so.

  const kind = card.type === 'base' && printings[0].rarity !== 'common' ? 'rareBase' : card.type === 'leader' || card.type === 'base' ? card.type : 'main';
  const name = card.title + (card.subtitle ? `, ${card.subtitle}` : '');
  const rules = [card.text, card.backText, card.extraText].join('\n');
  return {
    ...card,
    printings,
    name,
    kind,
    printing: printings.at(-1), // the newest: its art is shown
    rarity: printings[0].rarity, // the first printing's
    // Where the card is counted in the cube panel's table.
    row: mains.length > 1 ? 'multi' : mains[0] ?? 'none',
    col: sides.length === 1 ? sides[0] : 'neutral',
    rules: rules.toLowerCase(),
    search: fold([name, rules, card.traits.join(' ')].join(' ')),
    looksLikeRemoval: kind === 'main' && REMOVAL.some((re) => re.test(withoutReminders(`${card.text}\n${card.extraText}`))),
  };
}

export const cards = data.cards
  .map((card) => [card, card.printings.filter((p) => p.set in setOrder)])
  .filter(([, printings]) => printings.length)
  .map(([card, printings]) => describe(card, printings));

export const byId = new Map(cards.map((c) => [c.id, c]));

/** A printing's code, such as SOR_005. */
export const code = (p) => `${p.set}_${String(p.number).padStart(3, '0')}`;
export const byCode = new Map(cards.flatMap((c) => c.printings.map((p) => [code(p), c])));

/** The cards behind a list of ids. Ids that are not in this card list are skipped. */
export const cardsOf = (ids) => ids.map((id) => byId.get(id)).filter(Boolean);

const ROWS = [...MAIN, 'multi', 'none'];
const COLS = [...SIDE, 'neutral'];
const ORDERS = {
  name: (a, b) => a.name.localeCompare(b.name),
  cost: (a, b) => (a.cost ?? -1) - (b.cost ?? -1),
  power: (a, b) => (b.power ?? -1) - (a.power ?? -1),
  hp: (a, b) => (b.hp ?? -1) - (a.hp ?? -1),
  set: (a, b) => setOrder[a.printing.set] - setOrder[b.printing.set] || a.printing.number - b.printing.number,
  aspect: (a, b) => ROWS.indexOf(a.row) - ROWS.indexOf(b.row) || COLS.indexOf(a.col) - COLS.indexOf(b.col),
};
/** Compares two cards by one of the orders above, then by cost and name. */
export const sorter = (order) => (a, b) => ORDERS[order](a, b) || ORDERS.cost(a, b) || ORDERS.name(a, b);
