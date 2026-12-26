// Share links. The whole cube travels in the link, after the #, which browsers never send to a server.
// Cards are packed per set, one bit for each card number, so even a large cube fits in a chat message.
import type { Cube } from '../types.ts';
import { MAIN, byCode, cardsOf, code } from './cards.ts';
import { countOf } from './cube.ts';
import { clean, newId } from './merge.ts';

const PREFIX = '#cube=';
/** Some apps cut off longer links. An ordinary cube needs far less. */
const MAX_LENGTH = 20000;

// The variant of base64 that is made for addresses.
const toBase64 = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
const fromBase64 = (text: string) =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (char) =>
    char.charCodeAt(0),
  );

/** Writes a set of numbers as bits: bit 5 is on if 5 is in the set. Eight of them fit in a byte. */
function packNumbers(numbers: number[]): string {
  const bytes = new Uint8Array(Math.floor(Math.max(...numbers) / 8) + 1);
  for (const number of numbers) {
    bytes[Math.floor(number / 8)] |= 1 << (number % 8);
  }
  return toBase64(bytes);
}

function unpackNumbers(text: string): number[] {
  const numbers: number[] = [];
  for (const [index, byte] of fromBase64(text).entries()) {
    for (let bit = 0; bit < 8; bit++) {
      if (byte & (1 << bit)) {
        numbers.push(index * 8 + bit);
      }
    }
  }
  return numbers;
}

/** The packed card numbers of each set. */
type Packed = Record<string, string>;

function packCards(ids: string[]): Packed {
  const firstPrintings = cardsOf(ids).map((card) => card.printings[0]);
  const bySet = Map.groupBy(firstPrintings, (printing) => printing.set);
  const packed: Packed = {};
  for (const [set, printings] of bySet) {
    packed[set] = packNumbers(printings.map((printing) => printing.number));
  }
  return packed;
}

/** The cards' ids, with undefined for each card that is not in this card list. */
const unpackCards = (packed: Packed) =>
  Object.entries(packed).flatMap(([set, list]) =>
    unpackNumbers(list).map((number) => byCode.get(code({ set, number }))?.id),
  );

/** The cards there are several of, by how many. */
function packCopies(cube: Cube): Record<string, Packed> {
  const several = cube.cards.filter((id) => countOf(cube, id) > 1);
  const byCount = Map.groupBy(several, (id) => countOf(cube, id));
  return Object.fromEntries([...byCount].map(([count, ids]) => [count, packCards(ids)]));
}

function unpackCopies(packed: Record<string, Packed>): Record<string, number> {
  const copies: Record<string, number> = {};
  for (const [count, cards] of Object.entries(packed)) {
    for (const id of unpackCards(cards)) {
      if (id) {
        copies[id] = Number(count);
      }
    }
  }
  return copies;
}

/**
 * The part of a link that holds the cube. Left out: ruled-out cards, which are the author's own business, and the notes
 * unless asked for, because they are long and may be private. Links that people have already shared must keep working, so never change what a letter means.
 */
export function cubeToHash(cube: Cube, withNotes = false): string {
  // Whatever is undefined is left out of the JSON, which keeps the link short.
  const data = {
    v: 1,
    n: cube.name,
    d: cube.description || undefined,
    o: (withNotes && cube.notes) || undefined,
    g: cube.goals,
    a: cube.alignment,
    p: cube.aspects.length < MAIN.length ? cube.aspects : undefined,
    r: cube.rareBases || undefined,
    u: cube.uncapLeaders || undefined,
    f: cube.draft,
    t: Object.keys(cube.themes).length ? cube.themes : undefined,
    m: cube.singleton ? undefined : packCopies(cube), // only there if the cube is not singleton
    c: packCards(cube.cards),
  };
  return PREFIX + toBase64(new TextEncoder().encode(JSON.stringify(data)));
}

/** False for a cube with very many cards and different counts. Its link would be too long to open. */
export const fitsInLink = (hash: string) => hash.length <= MAX_LENGTH;

export const isCubeHash = (hash: string) => hash.startsWith(PREFIX);

/** The cube in a link and how many of its cards are unknown, or null. Anyone can write a link, so nothing in it is trusted. */
export function cubeFromHash(hash: string): { cube: Cube; missed: number } | null {
  if (!isCubeHash(hash) || !fitsInLink(hash)) {
    return null;
  }
  try {
    const data = JSON.parse(new TextDecoder().decode(fromBase64(hash.slice(PREFIX.length))));
    const found = unpackCards(data.c);
    const cards = found.filter((id) => id !== undefined);
    if (!cards.length) {
      return null;
    }
    const unchecked = {
      id: newId(),
      name: data.n,
      description: data.d,
      notes: data.o,
      cards,
      singleton: !data.m,
      copies: unpackCopies(data.m ?? {}),
      goals: data.g,
      alignment: data.a,
      aspects: data.p,
      rareBases: data.r,
      uncapLeaders: data.u,
      draft: data.f,
      themes: data.t,
    };
    const [cube] = clean({ cubes: [unchecked] }).cubes;
    return { cube, missed: found.length - cards.length };
  } catch {
    return null;
  }
}
