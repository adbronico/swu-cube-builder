// Live links: they lead to a copy of a cube in its owner's account, which follows each save. Ordinary share links hold the
// cube themselves, see share.ts. In an account, a shared copy has the same id as the cube it was made from.
import type { Cube } from '../types.ts';
import { byId } from './cards.ts';
import type { CloudPoint } from './cloud.ts';
import { NO_MODIFICATIONS, clean, newId, same } from './merge.ts';
import { packagesInUse } from './packages.ts';
import { parseJson } from './text.ts';

const PREFIX = '#shared=';
const SHORT_PREFIX = '#s=';

/** Whose cube a link leads to. */
export interface LiveTarget {
  uid: string;
  cubeId: string;
}

/** The copy that others see. */
export interface SharedDoc {
  id: string;
  /** The save of the cube that this was made from, so that an old copy never replaces a newer one. */
  rev: number;
  withNotes: boolean;
  data: string;
}
export interface SharedChanges {
  write: SharedDoc[];
  /** The ids of the copies to take away. */
  remove: string[];
}

export const liveHash = (uid: string, cubeId: string) =>
  `${PREFIX}${uid}/${encodeURIComponent(cubeId)}`;
export const shortHash = (code: string) => SHORT_PREFIX + code;
export const isLiveHash = (hash: string) =>
  hash.startsWith(PREFIX) || hash.startsWith(SHORT_PREFIX);

const CODE_LENGTH = 8;
const CODE_CHARACTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
/** As much of the hash as a number can hold exactly. It is enough for the whole code. */
const CODE_BYTES = 6;

/**
 * The code in a cube's short link. It is worked out from the cube's place, so that sharing the cube again gives the same
 * link. Never change how: people have shared these links, and deleting an account finds its links this way.
 */
export async function codeFor({ uid, cubeId }: LiveTarget): Promise<string> {
  const place = new TextEncoder().encode(`${uid}/${cubeId}`);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', place));
  let left = digest.slice(0, CODE_BYTES).reduce((number, byte) => number * 256 + byte, 0);
  let result = '';
  while (result.length < CODE_LENGTH) {
    result += CODE_CHARACTERS[left % CODE_CHARACTERS.length];
    left = Math.floor(left / CODE_CHARACTERS.length);
  }
  return result;
}

/** The code in a short link, or null if it is not one or is damaged. */
export const fromShortHash = (hash: string): string | null =>
  /^#s=([A-Za-z0-9]{8})$/.exec(hash)?.[1] ?? null;

/** Whose cube a long link leads to, or null if the link is damaged. Anyone can write a link, so its parts are checked. */
export function fromLiveHash(hash: string): LiveTarget | null {
  const [, uid, encoded] = /^#shared=([\w-]{1,128})\/([^/]+)$/.exec(hash) ?? [];
  try {
    const cubeId = decodeURIComponent(encoded ?? '');
    return uid && /^[^/]*[^/.][^/]*$/.test(cubeId) ? { uid, cubeId } : null;
  } catch {
    return null;
  }
}

/**
 * Leaves out what is the author's own business: what is ruled out or switched off, the packages of leaders that are not
 * in the cube, and the notes unless shared too.
 */
function forOthers({ id: _id, out: _out, notes, ...cube }: Cube, withNotes: boolean) {
  const { modifications } = cube;
  return {
    ...cube,
    modifications: modifications.packagedCards
      ? { ...modifications, packages: packagesInUse(cube) }
      : NO_MODIFICATIONS,
    notes: withNotes ? notes : '',
  };
}

export const toSharedDoc = (cube: Cube, rev: number, withNotes: boolean): SharedDoc => ({
  id: cube.id,
  rev,
  withNotes,
  data: JSON.stringify(forOthers(cube, withNotes)),
});

/** The cube in a shared copy and how many of its cards are unknown, or null if it is damaged. */
export function fromSharedData(data: string): { cube: Cube; missed: number } | null {
  const [cube] = clean({ cubes: [{ ...Object(parseJson(data)), id: newId() }] }).cubes;
  return cube ? { cube, missed: cube.cards.filter((id) => !byId.has(id)).length } : null;
}

/** What must change for the shared copies to match the cubes in the account. */
export function sharedChanges({ base, revs }: CloudPoint, docs: SharedDoc[]): SharedChanges {
  const cubes = new Map(base.cubes.map((cube) => [cube.id, cube]));
  const changes: SharedChanges = { write: [], remove: [] };
  for (const doc of docs) {
    const cube = cubes.get(doc.id);
    const rev = revs[doc.id] ?? 0;
    if (rev < doc.rev) {
      continue; // another device saved the cube since, and has updated this
    }
    if (!cube) {
      changes.remove.push(doc.id);
    } else if (!same(parseJson(doc.data), forOthers(cube, doc.withNotes))) {
      changes.write.push(toSharedDoc(cube, rev, doc.withNotes));
    }
  }
  return changes;
}
