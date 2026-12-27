// Turning what a person imports into a cube: as many cards as possible, the ones to ask about, and the settings that fit.
import type { Card, Cube, Draft, Goals, MainAspect } from '../types.ts';
import { MAIN, SIDE } from './cards.ts';
import { deckOf, printingsOf } from './cube.ts';
import { findCard, isCardName } from './find-cards.ts';
import { MAX_COPIES, clean, newId } from './merge.ts';
import { keepApart } from './packages.ts';
import { readSheets, readTable, tableIn, type Entry } from './read-table.ts';
import type { Sheet } from './read-xlsx.ts';
import { STANDARD_DRAFT, draftChoices, goalsFor, standardPlayers } from './targets.ts';
import { parseJson } from './text.ts';

/** A line that did not clearly name one card. */
export interface Unclear {
  text: string;
  count: number;
  suggestions: Card[];
  /** Whether the first suggestion is probably right. */
  isLikely: boolean;
}

export interface Imported {
  /** The cards that were found, with the settings from the file or the ones that fit. */
  cube: Cube;
  players: number;
  unclear: Unclear[];
  /** The cards that were listed more than once, or with a count. */
  repeated: Card[];
}

// ---------- reading lines ----------
type Json = Record<string, unknown>;
/** The object or list that a JSON text holds, or null if it is something else. */
const parseObject = (text: string): Json | null => {
  const value = parseJson(text);
  return value !== null && typeof value === 'object' ? (value as Json) : null;
};
/** Decks are a few levels deep. A file with thousands of them would be too much to go through. */
const MAX_DEPTH = 20;
const isTextList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');
const entry = (text: string, count = 1): Entry => ({ text, count, hints: {} });

/** The cards named in a JSON file: a list, one of this page's backups, or a deck where each card is an object with an id. */
function entriesIn(json: Json, depth = 0): Entry[] {
  if (isTextList(json)) {
    return json.map((text) => entry(text));
  }
  // A backup's other lists are not cards, even though four events share their names with its aspects.
  if (isTextList(json.cards)) {
    const { copies } = json as { copies?: Json };
    return json.cards.map((id) => entry(id, Number(copies?.[id]) || 1));
  }

  const own = typeof json.id === 'string' ? [entry(json.id, Number(json.count) || 1)] : [];
  if (depth >= MAX_DEPTH) {
    return own;
  }
  const inside = Object.values(json)
    .filter((value): value is Json => value !== null && typeof value === 'object')
    .flatMap((value) => entriesIn(value, depth + 1));
  return [...own, ...inside];
}

/** Splits "3 Vanquish", "3x Vanquish", "Vanquish x3" or "Vanquish (3)" into the card and its count. */
function readLine(line: string): Entry {
  if (isCardName(line)) {
    return entry(line); // some names start or end with a number
  }
  const before = /^(\d{1,3})\s*x?\s+(.+)$/i.exec(line);
  if (before) {
    return entry(before[2], Math.max(1, Number(before[1])));
  }
  const after = /^(.+?)\s*(?:\bx\s*(\d{1,3})|\((\d{1,3})\))$/i.exec(line);
  return after ? entry(after[1], Math.max(1, Number(after[2] ?? after[3]))) : entry(line);
}

/** A line between the cards, such as "Leaders", "Ground Units (45):" or a comment. */
const isHeading = (line: string) =>
  !isCardName(line) &&
  (/^(#|\/\/)|:$/.test(line) ||
    /^\W*(main ?(deck|board)|deck|side ?board|(ground |space |common |rare )?(leader|base|unit|event|upgrade)s?|total)\W*\d*\W*$/i.test(
      line,
    ));

const linesIn = (text: string) =>
  text
    .split('\n')
    .map((line) =>
      line
        .trim()
        .replace(/\s+/g, ' ')
        .replace(/^[-*•] /, ''),
    )
    .filter((line) => line && !isHeading(line))
    .map(readLine);

// ---------- working out the settings ----------
/** Whether a small part of a whole is more than a few strays. */
const isMoreThanStrays = (part: number, total: number) => part * 10 > total;
/** Up to this part of a list may be repeated by mistake. */
const STRAY_REPEATS = 0.02;

interface Counts {
  leaders: number;
  /** All cards but leaders and the bases that are not drafted. */
  main: number;
}

/** Targets that ask for no fewer cards than the list has. */
export function goalsToFit(players: number, draft: Draft, { leaders, main }: Counts): Goals {
  const goals = goalsFor(players, draft);
  return {
    leader: Math.max(goals.leader, leaders),
    main: Math.max(goals.main, main + (draft.leadersInTotal ? leaders : 0)),
  };
}

/** How many leaders and other cards a cube has, with the lines that are still unclear as other cards. */
export function countsOf(cube: Cube, unclear: Unclear[]): Counts {
  const deck = deckOf({ ...cube, singleton: false });
  const count = (kinds: Card['kind'][]) => deck.filter((card) => kinds.includes(card.kind)).length;
  const isLeader = ({ isLikely, suggestions }: Unclear) =>
    isLikely && suggestions[0].kind === 'leader';
  const sum = (list: Unclear[]) => list.reduce((total, line) => total + line.count, 0);
  return {
    leaders: count(['leader']) + sum(unclear.filter(isLeader)),
    main:
      count(cube.rareBases ? ['main', 'rareBase'] : ['main']) +
      sum(unclear.filter((line) => !isLeader(line))),
  };
}

/** Guesses the draft and the number of players from how many cards there are. */
function guessPlayers({ leaders, main }: Counts): { players: number; draft: Draft } {
  const [counted] = draftChoices(true);
  const withLeaders = standardPlayers({ leader: leaders, main: main + leaders }, counted);
  if (withLeaders) {
    return { players: withLeaders, draft: counted };
  }
  const perPlayer = goalsFor(1, STANDARD_DRAFT).main;
  return { players: Math.max(1, Math.round(main / perPlayer)), draft: STANDARD_DRAFT };
}

/** The settings that fit a list of cards that says nothing about them. */
function guessSettings(cube: Cube, unclear: Unclear[], repeated: Card[]) {
  const pack = deckOf(cube).filter((card) => card.kind === 'main');
  const perPlayer = goalsFor(1, STANDARD_DRAFT).main;
  const isEven = (count: number) => count > 0 && count % perPlayer === 0;

  // Rare bases are drafted if the numbers only come out even with them.
  const withBases = countsOf({ ...cube, rareBases: true }, unclear);
  const rareBases = !isEven(countsOf(cube, unclear).main) && isEven(withBases.main);
  const counts = rareBases ? withBases : countsOf(cube, unclear);
  const { players, draft } = guessPlayers(counts);

  const sides = SIDE.filter((side) => {
    const count = pack.filter((card) => card.col === side).length;
    return isMoreThanStrays(count, pack.filter((card) => card.col !== 'neutral').length);
  });
  const inOneAspect = pack.filter((card) => MAIN.some((aspect) => aspect === card.row));
  const aspects = MAIN.filter((aspect: MainAspect) =>
    isMoreThanStrays(
      inOneAspect.filter((card) => card.row === aspect).length * MAIN.length,
      inOneAspect.length,
    ),
  );
  return {
    players,
    settings: {
      singleton: repeated.length <= cube.cards.length * STRAY_REPEATS,
      goals: goalsToFit(players, draft, counts),
      draft,
      rareBases,
      aspects,
      alignment: sides.length === 1 ? sides[0] : 'both',
    },
  };
}

// ---------- putting it together ----------
/** A number of copies that a cube can have. Lists come from anywhere, and may ask for billions. */
const toCopies = (count: number) => Math.min(MAX_COPIES, Math.max(1, count));

function importEntries(entries: Entry[], name: string, json: Json | null = null): Imported {
  const found = new Map<string, { card: Card; count: number }>();
  const unclear: Unclear[] = [];
  for (const { text, count: listed, hints } of entries) {
    const count = toCopies(listed);
    const { card, suggestions, isLikely } = findCard(text.trim(), hints);
    if (card) {
      const known = found.get(card.id);
      found.set(card.id, { card: known?.card ?? card, count: (known?.count ?? 0) + count });
    } else {
      unclear.push({ text: text.trim(), count, suggestions, isLikely });
    }
  }
  const repeated = [...found.values()].filter(({ count }) => count > 1).map(({ card }) => card);

  const metadata = (json?.metadata ?? {}) as Json; // where some deck builders put the name
  const unchecked = {
    ...json,
    id: newId(),
    name: json?.name ?? metadata.name ?? name,
    cards: [...found.keys()],
    copies: Object.fromEntries([...found].map(([id, { count }]) => [id, count])),
    // A backup knows them itself. Other lists may name them by set code.
    printings: json?.printings ?? printingsOf([...found.values()].map(({ card }) => card)),
    singleton: json?.singleton ?? !repeated.length,
  };
  const [cube] = clean({ cubes: [unchecked] }).cubes;
  if (json?.goals) {
    // One of this page's backups, which knows its settings.
    const { goals, draft } = cube;
    const players =
      standardPlayers(goals, draft) ??
      Math.max(1, Math.round(goals.main / goalsFor(1, draft).main));
    return { cube, players, unclear, repeated };
  }
  const { players, settings } = guessSettings(cube, unclear, repeated);
  const [fitted] = clean({ cubes: [{ ...cube, ...settings }] }).cubes;
  return { cube: fitted, players, unclear, repeated };
}

const STANDARD_NAME = 'Imported cube';

/** Reads a list with one card per line, a table, or JSON. */
export function readList(contents: string, name = STANDARD_NAME): Imported {
  const text = contents.replace(/\r\n?/g, '\n'); // Excel for Mac can end its lines with only a \r
  const json = parseObject(text);
  if (json) {
    return importEntries(entriesIn(json), name, json);
  }
  const table = tableIn(text);
  return importEntries(table ? readTable(table) : linesIn(text), name);
}
/** Reads a spreadsheet. */
export const readWorkbook = (sheets: Sheet[], name = STANDARD_NAME): Imported =>
  importEntries(readSheets(sheets), name);

/** A name for the cube from the file's, such as "Hero Cube" from "Hero_Cube_cardlist_v2.xlsx". */
export function nameFromFile(file: string): string {
  const words = file
    .replace(/\.\w+$/, '')
    .replace(/[_\s]+/g, ' ')
    .trim();
  const start = words.replace(/[\s-]+(card ?list|list|data|export|backup|version|v\d).*$/i, '');
  return start || words || STANDARD_NAME;
}

/**
 * Adds the cards that the person picked for unclear lines, in the printing they were suggested with, and makes room for
 * any leaders among them.
 */
export function withPicked(cube: Cube, picked: { card: Card; count: number }[]): Cube {
  const cards = new Set(cube.cards);
  const copies = { ...cube.copies };
  for (const { card, count } of picked) {
    const { id } = card;
    const total = toCopies((cards.has(id) ? (copies[id] ?? 1) : 0) + count);
    cards.add(id);
    if (total > 1) {
      copies[id] = total;
    }
  }
  const added = picked.map(({ card }) => card).filter(({ id }) => !cube.cards.includes(id));
  const printings = { ...cube.printings, ...printingsOf(added) };
  const complete = { ...cube, cards: [...cards], copies, printings };
  const { leaders } = countsOf(complete, []);
  const goals = { ...cube.goals, leader: Math.max(cube.goals.leader, leaders) };
  return keepApart(picked.length ? { ...complete, goals } : complete);
}
