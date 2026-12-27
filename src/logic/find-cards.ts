// Finding the card that a person meant, from a name or code that may have mistakes in it.
import type { Aspect, Card, CardType } from '../types.ts';
import { byCode, byId, cards, code, withPrinting } from './cards.ts';
import { fold } from './text.ts';

/** What else a list says about a card. It helps to tell cards with the same title apart. */
export interface Hints {
  type?: CardType;
  arena?: 'ground' | 'space';
  cost?: number;
  aspects?: Aspect[];
}

/** The card a text means, or the ones it may mean, the likeliest first. */
export interface Found {
  card: Card | null;
  /** Whether the first suggestion is probably right, as with a small typing mistake. */
  isLikely: boolean;
  suggestions: Card[];
}

const MAX_SUGGESTIONS = 8;
/** How alike two names are, from 0 to 1: less than this is not worth suggesting. */
const WORTH_SUGGESTING = 0.4;
const LIKELY = 0.75;
/** How far ahead of the second suggestion a likely one is. */
const CLEAR_LEAD = 0.08;
/** What each matching fact, such as the cost, adds to that. */
const HINT_BONUS = 0.04;

/** Only letters and digits, so that spaces, commas and accents make no difference. */
const squash = (text: string) => fold(text).replace(/[^a-z0-9]/g, '');
const byFullName = new Map(cards.map((card) => [squash(card.title + card.subtitle), card]));
/** Several cards can share a title, and then only differ in their subtitle. */
const byTitle = Map.groupBy(cards, (card) => squash(card.title));

/** Whether a text is the name of a card, with or without its subtitle. */
export const isCardName = (text: string) =>
  byFullName.has(squash(text)) || byTitle.has(squash(text));

const setCodes = new Set(cards.flatMap((card) => card.printings.map(({ set }) => set)));
/** A set and a number, such as SOR_005, "SOR 5" or "(SOR) 5". */
const CODE = /[([]?\b([A-Z]{2,3}\d{0,2})[)\]\s_#-]{1,3}(\d{1,3})\b[)\]]?/gi;

/** Takes a set code out of a text. Gives the rest, which may be a name, and the card if there is one with that code, as printed there. */
export function splitCode(text: string): { name: string; hasCode: boolean; card?: Card } {
  for (const [whole, set, number] of text.matchAll(CODE)) {
    if (setCodes.has(set.toUpperCase())) {
      const printing = code({ set: set.toUpperCase(), number: Number(number) });
      const card = byCode.get(printing);
      return {
        name: text.replace(whole, ' ').trim(),
        hasCode: true,
        card: card && withPrinting(card, printing),
      };
    }
  }
  return { name: text, hasCode: false };
}

/** How many of the facts are true for a card. */
function agreement(card: Card, { type, arena, cost, aspects }: Hints): number {
  const facts = [
    type !== undefined && card.type === type,
    arena !== undefined && card.arena === arena,
    cost !== undefined && card.cost === cost,
    aspects !== undefined &&
      aspects.every((aspect) => card.aspects.includes(aspect)) &&
      card.aspects.every((aspect) => aspects.includes(aspect)),
  ];
  return facts.filter(Boolean).length;
}

/** The pairs of letters in a name. Two names with a typing mistake between them still share most pairs. */
function pairsOf(text: string): Set<string> {
  const pairs = new Set<string>();
  for (let index = 0; index < text.length - 1; index++) {
    pairs.add(text.slice(index, index + 2));
  }
  return pairs;
}

/** A card's full name or its title alone, and how many pairs of letters it has. */
interface Name {
  card: Card;
  size: number;
}
/** The names that have each pair of letters, so that a search only looks at names that have something in common. */
let namesByPair: Map<string, Name[]> | null = null;

function indexNames(): Map<string, Name[]> {
  const index = new Map<string, Name[]>();
  for (const card of cards) {
    for (const text of new Set([card.title + card.subtitle, card.title])) {
      const pairs = pairsOf(squash(text));
      const name = { card, size: pairs.size };
      for (const pair of pairs) {
        const names = index.get(pair);
        if (names) {
          names.push(name);
        } else {
          index.set(pair, [name]);
        }
      }
    }
  }
  return index;
}

/** How alike each card's name is to a text, from 0 to 1. Cards that have nothing in common with it are left out. */
function likenesses(text: string): Map<Card, number> {
  // Only worked out when a list has a mistake in it, which most visits never see.
  namesByPair ??= indexNames();
  const wanted = pairsOf(squash(text));
  const shared = new Map<Name, number>();
  for (const pair of wanted) {
    for (const name of namesByPair.get(pair) ?? []) {
      shared.set(name, (shared.get(name) ?? 0) + 1);
    }
  }

  const best = new Map<Card, number>();
  for (const [{ card, size }, count] of shared) {
    const likeness = (2 * count) / (wanted.size + size);
    best.set(card, Math.max(best.get(card) ?? 0, likeness));
  }
  return best;
}

/** Cards with a name like this one, the most alike first. */
function similar(text: string, hints: Hints): { card: Card; score: number }[] {
  return [...likenesses(text)]
    .filter(([, likeness]) => likeness >= WORTH_SUGGESTING)
    .map(([card, likeness]) => ({ card, score: likeness + HINT_BONUS * agreement(card, hints) }))
    .sort((a, b) => b.score - a.score || a.card.name.localeCompare(b.card.name))
    .slice(0, MAX_SUGGESTIONS);
}

const sure = (card: Card): Found => ({ card, isLikely: true, suggestions: [card] });

/** Finds a card by its id, its name, its set code, or a name and a code that agree. */
export function findCard(text: string, hints: Hints = {}): Found {
  const exact = byId.get(text) ?? byFullName.get(squash(text));
  if (exact) {
    return sure(exact);
  }
  const { name, hasCode, card } = splitCode(text);
  if (!hasCode) {
    return findByName(text, hints);
  }
  if (!card) {
    return findByName(name, hints); // no card has that number, so the name is all there is
  }

  // The name may have a mistake in it, but not be that of another card: then one of the two is wrong.
  const fullName = byFullName.get(squash(name));
  const versions = fullName ? [fullName] : (byTitle.get(squash(name)) ?? []);
  if (!versions.length || versions.some(({ id }) => id === card.id)) {
    return sure(card);
  }
  return { card: null, isLikely: false, suggestions: [...versions, card] };
}

function findByName(text: string, hints: Hints): Found {
  const exact = byFullName.get(squash(text));
  if (exact) {
    return sure(exact);
  }

  const versions = byTitle.get(squash(text));
  if (versions) {
    const scored = versions
      .map((card) => ({ card, score: agreement(card, hints) }))
      .sort((a, b) => b.score - a.score);
    if (scored.length === 1 || scored[0].score > scored[1].score) {
      return sure(scored[0].card);
    }
    return { card: null, isLikely: false, suggestions: scored.map(({ card }) => card) };
  }

  const close = similar(text, hints);
  const lead = (close[0]?.score ?? 0) - (close[1]?.score ?? 0);
  return {
    card: null,
    isLikely: close.length > 0 && close[0].score >= LIKELY && lead >= CLEAR_LEAD,
    suggestions: close.map(({ card }) => card),
  };
}
