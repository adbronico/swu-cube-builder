// Share links. The whole cube travels in the link, after the #, which browsers never send to a server.
// Cards are packed per set, one bit for each card number, so even a large cube fits in a chat message.
import type { Cube } from '../types.ts';
import { MAIN, byCode, cardsOf, code } from './cards.ts';
import { countOf } from './cube.ts';
import { clean, newId } from './merge.ts';

const PREFIX = '#cube=';
const MAX_LENGTH = 20000;

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const fromBase64 = (text: string) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));

function packNumbers(numbers: number[]): string {
  const bytes = new Uint8Array((Math.max(...numbers) >> 3) + 1);
  for (const n of numbers) bytes[n >> 3] |= 1 << (n & 7);
  return toBase64(bytes);
}
const unpackNumbers = (text: string) => [...fromBase64(text)].flatMap((byte, i) => [0, 1, 2, 3, 4, 5, 6, 7].filter((bit) => byte >> bit & 1).map((bit) => i * 8 + bit));

type Packed = Record<string, string>;
/** Card numbers by set. */
function packCards(ids: string[]): Packed {
  const numbers: Record<string, number[]> = {};
  for (const { printings: [first] } of cardsOf(ids)) (numbers[first.set] ??= []).push(first.number);
  return Object.fromEntries(Object.entries(numbers).map(([set, list]) => [set, packNumbers(list)]));
}
const unpackCards = (packed: Packed) => Object.entries(packed).flatMap(([set, list]) => unpackNumbers(list).map((number) => byCode.get(code({ set, number }))?.id));

/** The cards there are several of, by how many. */
function packCopies(cube: Cube): Record<string, Packed> {
  const byCount = Object.groupBy(cube.cards.filter((id) => countOf(cube, id) > 1), (id) => countOf(cube, id));
  return Object.fromEntries(Object.entries(byCount).map(([n, ids]) => [n, packCards(ids!)]));
}
const unpackCopies = (packed: Record<string, Packed>) => Object.fromEntries(Object.entries(packed).flatMap(([n, cards]) => unpackCards(cards).map((id) => [id, Number(n)])));

/** The part of a link that holds the cube. Left out: ruled-out cards, which are the author's own business, and the notes, which are too long. */
export function cubeToHash(cube: Cube): string {
  const data = {
    v: 1,
    n: cube.name,
    d: cube.description || undefined,
    g: cube.goals,
    a: cube.alignment,
    p: cube.aspects.length < MAIN.length ? cube.aspects : undefined,
    r: cube.rareBases || undefined,
    u: cube.uncapLeaders || undefined,
    t: Object.keys(cube.themes).length ? cube.themes : undefined,
    m: cube.singleton ? undefined : packCopies(cube), // only there if the cube is not singleton
    c: packCards(cube.cards),
  };
  return PREFIX + toBase64(new TextEncoder().encode(JSON.stringify(data)));
}

export const isCubeHash = (hash: string) => hash.startsWith(PREFIX);

/** The cube in a link and how many of its cards are unknown, or null. Anyone can write a link, so nothing in it is trusted. */
export function cubeFromHash(hash: string): { cube: Cube; missed: number } | null {
  if (!isCubeHash(hash) || hash.length > MAX_LENGTH) return null;
  try {
    const data = JSON.parse(new TextDecoder().decode(fromBase64(hash.slice(PREFIX.length))));
    const found = unpackCards(data.c);
    const cards = found.filter((id) => id !== undefined);
    if (!cards.length) return null;
    const { cubes: [cube] } = clean({ cubes: [{ id: newId(), name: data.n, description: data.d, cards, singleton: !data.m, copies: unpackCopies(data.m ?? {}), goals: data.g, alignment: data.a, aspects: data.p, rareBases: data.r, uncapLeaders: data.u, themes: data.t }] });
    return { cube, missed: found.length - cards.length };
  } catch {
    return null;
  }
}
