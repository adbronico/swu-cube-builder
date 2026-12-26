// Reads the share links from before 27 December 2026, which start with #cube= and were about three times as long. The page
// does not write them anymore, but people have shared them. So never change what a letter means, or how cards are read.
import { byCode, code } from './cards.ts';

export const OLD_PREFIX = '#cube=';

const fromBase64 = (text: string) =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (char) =>
    char.charCodeAt(0),
  );

/** The numbers in a set of bits: bit 5 is on if 5 is in it. Eight of them fit in a byte. */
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

/** The cards' ids, with undefined for each card that is not in this card list. */
const unpackCards = (packed: Packed) =>
  Object.entries(packed).flatMap(([set, list]) =>
    unpackNumbers(list).map((number) => byCode.get(code({ set, number }))?.id),
  );

/** How many there are of the cards that the cube has several of. They are packed by that number. */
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

/** What an old link says about a cube. Nothing in it has been checked. Throws an error if the link is damaged. */
export function readOldLink(hash: string) {
  const data = JSON.parse(new TextDecoder().decode(fromBase64(hash.slice(OLD_PREFIX.length))));
  return {
    name: data.n,
    description: data.d,
    notes: data.o,
    cards: unpackCards(data.c),
    singleton: !data.m, // only there if the cube is not singleton
    copies: unpackCopies(data.m ?? {}),
    goals: data.g,
    alignment: data.a,
    aspects: data.p,
    rareBases: data.r,
    uncapLeaders: data.u,
    draft: data.f,
    themes: data.t,
  };
}
