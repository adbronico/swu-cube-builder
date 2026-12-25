// Share links. The whole cube travels in the link, after the #, which browsers never send to a server.
// Cards are packed per set, one bit for each card number, so even a large cube fits in a chat message.
import type { Cube } from '../types.ts';
import { MAIN, byCode, cardsOf, code } from './cards.ts';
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

/** The part of a link that holds the cube. Left out: ruled-out cards, which are the author's own business, and the notes, which are too long. */
export function cubeToHash(cube: Cube): string {
  const numbers: Record<string, number[]> = {};
  for (const { printings: [first] } of cardsOf(cube.cards)) (numbers[first.set] ??= []).push(first.number);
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
    c: Object.fromEntries(Object.entries(numbers).map(([set, list]) => [set, packNumbers(list)])),
  };
  return PREFIX + toBase64(new TextEncoder().encode(JSON.stringify(data)));
}

export const isCubeHash = (hash: string) => hash.startsWith(PREFIX);

/** The cube in a link and how many of its cards are unknown, or null. Anyone can write a link, so nothing in it is trusted. */
export function cubeFromHash(hash: string): { cube: Cube; missed: number } | null {
  if (!isCubeHash(hash) || hash.length > MAX_LENGTH) return null;
  try {
    const data = JSON.parse(new TextDecoder().decode(fromBase64(hash.slice(PREFIX.length))));
    const found = Object.entries<string>(data.c).flatMap(([set, list]) => unpackNumbers(list).map((number) => byCode.get(code({ set, number }))?.id));
    const cards = found.filter((id) => id !== undefined);
    if (!cards.length) return null;
    const { cubes: [cube] } = clean({ cubes: [{ id: newId(), name: data.n, description: data.d, cards, goals: data.g, alignment: data.a, aspects: data.p, rareBases: data.r, uncapLeaders: data.u, themes: data.t }] });
    return { cube, missed: found.length - cards.length };
  } catch {
    return null;
  }
}
