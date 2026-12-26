// What to save to an account, and what to take from it. An account holds one document per cube, plus one for settings
// that apply to all of the person's cubes. Each document's rev goes up by one with every save.
import type { Cube, CubeData } from '../types.ts';
import { clean, isUntouchedStarter, same } from './merge.ts';

/** Stands in for a cube's id in the document that holds the settings. */
export const SETTINGS = '';

export interface CloudChange {
  id: string;
  rev: number;
  deleted: boolean;
  data: string;
}
/** Updated is when it was saved, in milliseconds. */
export interface CloudDoc extends CloudChange {
  updated: number;
}

/** Where this browser and an account last agreed. */
export interface CloudPoint {
  uid: string;
  email: string;
  /** When the newest document seen was saved. Only newer ones need to be read. */
  since: number;
  revs: Record<string, number>;
  base: CubeData;
  /** What was sent to the account without an answer yet. It may have arrived, or not. */
  sending?: SentChange[];
  /** Whether a save has not reached the copies that others see by a share link. */
  areLinksBehind?: boolean;
}
/** Enough to recognize a change in the account later, without storing the whole cube again. */
interface SentChange {
  id: string;
  rev: number;
  mark: string;
}
export const newPoint = (uid: string, email: string): CloudPoint => ({
  uid,
  email,
  since: 0,
  revs: {},
  base: { cubes: [], removal: {} },
});

/** A short text that is different for different data. It only has to tell a few saves of one cube apart. */
function markOf({ deleted, data }: CloudChange): string {
  let hash = 0;
  for (let index = 0; index < data.length; index++) {
    hash = (Math.imul(hash, 31) + data.charCodeAt(index)) | 0;
  }
  return `${deleted}:${data.length}:${hash}`;
}

/** The point to keep while saving. A save can arrive without this browser hearing of it, as when the page is closed. */
export const withSending = (point: CloudPoint, changes: CloudChange[]): CloudPoint => ({
  ...point,
  sending: [
    ...(point.sending ?? []),
    ...changes.map((change) => ({ id: change.id, rev: change.rev, mark: markOf(change) })),
  ],
});

/** Forgets what was sent for a cube once the account is known to be that far. */
const stillSending = ({ sending = [] }: CloudPoint, revs: Record<string, number>) =>
  sending.filter(({ id, rev }) => rev > (revs[id] ?? 0));

/**
 * What this browser's own changes must be compared with: the last agreement, plus its saves that turn out to have
 * arrived. Without those, its own save would look like a change from another device, and undo what was done here since.
 */
export function ownBase(point: CloudPoint, docs: CloudDoc[]): CubeData {
  const isOwn = (doc: CloudDoc) =>
    (point.sending ?? []).some(
      ({ id, rev, mark }) => id === doc.id && rev === doc.rev && mark === markOf(doc),
    );
  return receive(point, docs.filter(isOwn)).base;
}

function parse(text: string): Record<string, unknown> {
  try {
    return Object(JSON.parse(text));
  } catch {
    return {};
  }
}

/** The point after reading documents from the account. Its base is then the account's copy. */
export function receive(point: CloudPoint, docs: CloudDoc[]): CloudPoint {
  const revs = { ...point.revs };
  const cubes = new Map(point.base.cubes.map((cube) => [cube.id, cube]));
  let { since } = point;
  let { removal } = point.base;
  for (const doc of docs) {
    if (doc.id !== SETTINGS) {
      since = Math.max(since, doc.updated);
    }
    if (doc.rev <= (revs[doc.id] ?? 0)) {
      continue; // seen before
    }
    revs[doc.id] = doc.rev;
    if (doc.id === SETTINGS) {
      removal = clean({ removal: parse(doc.data) }).removal;
      continue;
    }
    const [cube] = doc.deleted ? [] : clean({ cubes: [{ ...parse(doc.data), id: doc.id }] }).cubes;
    if (cube) {
      cubes.set(doc.id, cube);
    } else {
      cubes.delete(doc.id);
    }
  }

  return {
    ...point,
    since,
    revs,
    base: { cubes: [...cubes.values()], removal },
    sending: stillSending(point, revs),
  };
}

/** What must be saved for the account to hold these cubes. */
export function changesTo({ base, revs }: CloudPoint, { cubes, removal }: CubeData): CloudChange[] {
  const before = new Map(base.cubes.map((cube) => [cube.id, cube]));
  const kept = new Set(cubes.map((cube) => cube.id));
  const change = (id: string, data: unknown, deleted = false): CloudChange => ({
    id,
    rev: (revs[id] ?? 0) + 1,
    deleted,
    data: deleted ? '' : JSON.stringify(data),
  });
  const write = ({ id, ...cube }: Cube) => change(id, cube);
  return [
    ...cubes
      .filter((cube) => !isUntouchedStarter(cube) && !same(before.get(cube.id), cube))
      .map(write),
    // Marked as deleted instead of removed, so that other devices find out.
    ...base.cubes.filter((cube) => !kept.has(cube.id)).map((cube) => change(cube.id, null, true)),
    ...(same(base.removal, removal) ? [] : [change(SETTINGS, removal)]),
  ];
}

/** The point after saving those changes. */
export const saved = (
  point: CloudPoint,
  changes: CloudChange[],
  { cubes, removal }: CubeData,
): CloudPoint => {
  const revs = { ...point.revs, ...Object.fromEntries(changes.map(({ id, rev }) => [id, rev])) };
  return {
    ...point,
    revs,
    base: { cubes: cubes.filter((cube) => !isUntouchedStarter(cube)), removal },
    sending: stillSending(point, revs),
  };
};
