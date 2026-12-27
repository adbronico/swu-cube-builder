// Share links. The whole cube travels in the link, after the #, which browsers never send to a server.
// Links that people have already shared must keep working. So never change the order in which things are written here,
// or the lists below. A new cube setting goes in `Rest`, with a letter of its own: links without it still open.
import type { Card, Cube, Modifications } from '../types.ts';
import { MAIN, SIDE, byCode, byId, cardsOf, code } from './cards.ts';
import { cardsIn, countOf } from './cube.ts';
import { LinkReader, LinkWriter } from './link-bits.ts';
import { NO_MODIFICATIONS, clean, newId } from './merge.ts';
import { OLD_PREFIX, readOldLink } from './old-links.ts';
import { packagesIn } from './packages.ts';

const PREFIX = '#c=';
/** Some apps cut off longer links. An ordinary cube needs far less. */
const MAX_LENGTH = 20000;

const ALIGNMENTS = [undefined, ...SIDE, 'both'] as const;
const ALIGNMENT_BITS = 2;
/** Sets are written as their place in this list, because that is shorter. Only add to the end. */
const SETS = 'SOR SHD TWI JTL LOF IBH SEC LAW TS26 ASH HMW IC27'.split(' ');
const SET_BITS = 5;
/** Stands before the code of a set that is not in the list. Such a set works too, and takes a few characters more. */
const OTHER_SET = 2 ** SET_BITS - 1;

/** What most cubes do not have, as JSON. Whatever is undefined is left out of that. */
interface Rest {
  /** Description. */
  d?: string;
  /** Notes. */
  o?: string;
  /** Themes. */
  t?: Record<string, string>;
  /** The printings that were picked instead of the newest, by set, such as "SOR 33 61 SHD 30". */
  p?: string;
  /**
   * The cards that come with leaders, if that is switched on: a text for each leader, with its code and then those of
   * its cards, such as "SOR_005 SOR_033 SHD_030*2".
   */
  k?: string[];
}

function writeSet(link: LinkWriter, set: string): void {
  const index = SETS.indexOf(set);
  link.fixed(index < 0 ? OTHER_SET : index, SET_BITS);
  if (index < 0) {
    link.text(set);
  }
}

function readSet(link: LinkReader): string {
  const index = link.fixed(SET_BITS);
  return index === OTHER_SET ? link.text() : SETS[index];
}

/** Writes the cards by set. In each set, the gaps between the card numbers are written: they are small, and so short. */
function writeCards(link: LinkWriter, cube: Cube): void {
  const cards = cardsOf(cube.cards).map(({ id, printings }) => ({ id, ...printings[0] }));
  const bySet = Map.groupBy(cards, (card) => card.set);
  link.whole(bySet.size);
  for (const [set, unsorted] of bySet) {
    const inSet = unsorted.toSorted((a, b) => a.number - b.number);
    writeSet(link, set);
    link.whole(inSet.length);
    link.list(inSet.map(({ number }, index) => number - (inSet[index - 1]?.number ?? -1) - 1));
    if (!cube.singleton) {
      link.list(inSet.map(({ id }) => countOf(cube, id) - 1));
    }
  }
}

/** The cards' ids, with undefined for each card that is not in this card list, and how many of each there are. */
function readCards(link: LinkReader, singleton: boolean) {
  const cards: (string | undefined)[] = [];
  const copies: Record<string, number> = {};
  for (let left = link.whole(); left > 0; left--) {
    const set = readSet(link);
    const gaps = link.list(link.whole());
    const extra = singleton ? [] : link.list(gaps.length);
    let number = -1;
    for (const [index, gap] of gaps.entries()) {
      number += gap + 1;
      const id = byCode.get(code({ set, number }))?.id;
      cards.push(id);
      if (id && extra[index]) {
        copies[id] = extra[index] + 1;
      }
    }
  }
  return { cards, copies };
}

/** Only the printings that are not the newest, because a card without one shows that anyway. */
function writePrintings(cube: Cube): string {
  const packaged = packagesIn(cube).flatMap(({ lines }) => lines.map(({ card }) => card));
  const picked = [
    ...new Map([...cardsIn(cube), ...packaged].map((card) => [card.id, card])).values(),
  ]
    .filter((card) => card.printing !== byId.get(card.id)?.printing)
    .map((card) => card.printing);
  return [...Map.groupBy(picked, (printing) => printing.set)]
    .map(([set, inSet]) => [set, ...inSet.map((printing) => printing.number)].join(' '))
    .join(' ');
}

function readPrintings(text: unknown): Record<string, string> {
  const printings: Record<string, string> = {};
  let set = '';
  for (const word of typeof text === 'string' ? text.split(' ') : []) {
    if (!/^\d+$/.test(word)) {
      set = word;
      continue;
    }
    const printing = code({ set, number: word });
    const card = byCode.get(printing);
    if (card) {
      printings[card.id] = printing;
    }
  }
  return printings;
}

function writePackages(cube: Cube): string[] {
  const codeOf = (card: Card) => code(card.printings[0]);
  return packagesIn(cube).map(({ leader, lines }) =>
    [
      codeOf(leader),
      ...lines.map(({ card, count }) => codeOf(card) + (count > 1 ? `*${count}` : '')),
    ].join(' '),
  );
}

function readPackages(list: unknown): Modifications {
  if (!Array.isArray(list)) {
    return NO_MODIFICATIONS;
  }
  const packages = list
    .filter((text) => typeof text === 'string')
    .flatMap((text) => {
      const [leaderCode, ...words] = text.split(' ');
      const leader = byCode.get(leaderCode);
      const cards = words.flatMap((word) => {
        const [cardCode, count = '1'] = word.split('*');
        const card = byCode.get(cardCode);
        return card ? [[card.id, Number(count)]] : [];
      });
      return leader ? [[leader.id, Object.fromEntries(cards)]] : [];
    });
  return { packagedCards: true, packages: Object.fromEntries(packages) };
}

/**
 * The part of a link that holds the cube. Left out: ruled-out cards, which are the author's own business, and the notes
 * unless asked for, because they are long and may be private.
 */
export function cubeToHash(cube: Cube, withNotes = false): string {
  const link = new LinkWriter();
  link.text(cube.name);
  link.flag(cube.singleton);
  link.flag(cube.rareBases);
  link.flag(cube.uncapLeaders);
  link.fixed(ALIGNMENTS.indexOf(cube.alignment), ALIGNMENT_BITS);
  for (const aspect of MAIN) {
    link.flag(cube.aspects.includes(aspect));
  }
  link.whole(cube.goals.leader);
  link.whole(cube.goals.main);
  link.whole(cube.draft.packs);
  link.whole(cube.draft.size);
  link.flag(cube.draft.leadersInTotal);
  writeCards(link, cube);

  const rest: Rest = {
    d: cube.description || undefined,
    o: (withNotes && cube.notes) || undefined,
    t: Object.keys(cube.themes).length ? cube.themes : undefined,
    p: writePrintings(cube) || undefined,
    k: packagesIn(cube).length ? writePackages(cube) : undefined,
  };
  const hasRest = Object.values(rest).some((value) => value !== undefined);
  link.flag(hasRest);
  if (hasRest) {
    link.text(JSON.stringify(rest));
  }
  return PREFIX + link.toString();
}

/** What a link says about a cube. Nothing in it has been checked. Throws an error if the link is damaged. */
function readLink(hash: string) {
  const link = new LinkReader(hash.slice(PREFIX.length));
  // Everything is read in the order in which `cubeToHash` writes it.
  const name = link.text();
  const singleton = link.flag();
  const rareBases = link.flag();
  const uncapLeaders = link.flag();
  const alignment = ALIGNMENTS[link.fixed(ALIGNMENT_BITS)];
  const aspects = MAIN.filter(() => link.flag());
  const goals = { leader: link.whole(), main: link.whole() };
  const draft = { packs: link.whole(), size: link.whole(), leadersInTotal: link.flag() };
  const { cards, copies } = readCards(link, singleton);
  const rest = link.flag() ? JSON.parse(link.text()) : {};
  return {
    name,
    description: rest.d,
    notes: rest.o,
    cards,
    singleton,
    copies,
    printings: readPrintings(rest.p),
    goals,
    alignment,
    aspects,
    rareBases,
    uncapLeaders,
    draft,
    themes: rest.t,
    modifications: readPackages(rest.k),
  };
}

/** False for a cube with very long notes. Its link would be too long to open. */
export const fitsInLink = (hash: string) => hash.length <= MAX_LENGTH;

export const isCubeHash = (hash: string) => hash.startsWith(PREFIX) || hash.startsWith(OLD_PREFIX);

/** The cube in a link and how many of its cards are unknown, or null. Anyone can write a link, so nothing in it is trusted. */
export function cubeFromHash(hash: string): { cube: Cube; missed: number } | null {
  if (!isCubeHash(hash) || !fitsInLink(hash)) {
    return null;
  }
  try {
    const found = hash.startsWith(OLD_PREFIX) ? readOldLink(hash) : readLink(hash);
    const cards = found.cards.filter((id) => id !== undefined);
    if (!cards.length) {
      return null;
    }
    const [cube] = clean({ cubes: [{ ...found, id: newId(), cards }] }).cubes;
    return { cube, missed: found.cards.length - cards.length };
  } catch {
    return null;
  }
}
