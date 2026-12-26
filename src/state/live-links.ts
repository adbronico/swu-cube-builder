// Turning a live link on and off. Saving the cube updates what it shows: see cloud.ts.
import {
  codeFor,
  fromLiveHash,
  fromSharedData,
  fromShortHash,
  liveHash,
  shortHash,
  toSharedDoc,
  type SharedDoc,
} from '../logic/live-links.ts';
import type { Cube } from '../types.ts';
import { checkCloud, currentDrive, getPoint } from './cloud.ts';
import { readPublicDoc, readShortLink } from './public-docs.ts';

function account() {
  const drive = currentDrive();
  const point = getPoint();
  if (!drive || !point) {
    throw new Error('Nobody is signed in');
  }
  return { drive, point };
}

/**
 * The part of the address that leads to one of this person's cubes. The short link is made if there is none yet. If that
 * fails, the long one works too.
 */
async function hashOf(cubeId: string): Promise<string> {
  const { drive, point } = account();
  const target = { uid: point.uid, cubeId };
  try {
    const code = await codeFor(target);
    if (await drive.claimCode(code, cubeId)) {
      return shortHash(code);
    }
  } catch (error) {
    console.warn('Making a short link failed:', error);
  }
  return liveHash(target.uid, cubeId);
}

/** How a cube is shared, or null if it is not. */
export async function readLiveLink(
  cubeId: string,
): Promise<{ hash: string; withNotes: boolean } | null> {
  const docs = await account().drive.readShared();
  const copy = docs.find(({ id }) => id === cubeId);
  return copy ? { hash: await hashOf(cubeId), withNotes: copy.withNotes } : null;
}

/** The copy to share of a cube, as it was last saved to the account. */
async function copyOf(cubeId: string, withNotes: boolean): Promise<SharedDoc> {
  await checkCloud(); // another device may have saved the cube since, and an older version is refused
  const { point } = account();
  const cube = point.base.cubes.find(({ id }) => id === cubeId);
  if (!cube) {
    throw new Error('This cube is not in the account');
  }
  return toSharedDoc(cube, point.revs[cubeId], withNotes);
}

/** Lets everyone with the link see the cube as it was last saved to the account. Gives the link's part of the address. */
export async function shareLive(cubeId: string, withNotes: boolean): Promise<string> {
  const copy = await copyOf(cubeId, withNotes);
  await account().drive.share(copy);
  return hashOf(cubeId);
}

/** Adds the notes to a shared cube, or takes them out. Gives false if it is not shared anymore, and leaves it so. */
export async function shareNotes(cubeId: string, withNotes: boolean): Promise<boolean> {
  const copy = await copyOf(cubeId, withNotes);
  let isShared = false;
  await account().drive.updateShared((copies) => {
    isShared = copies.some(({ id }) => id === cubeId);
    return { write: isShared ? [copy] : [], remove: [] };
  });
  return isShared;
}

/** The short link stays reserved, and says that the cube is not shared. Sharing the cube again makes it work again. */
export const stopSharing = (cubeId: string) => account().drive.stopSharing(cubeId);

/** Reads the cube that a long or short link leads to, or gives null if it is not shared. */
export async function readSharedCube(hash: string): Promise<{ cube: Cube; missed: number } | null> {
  const code = fromShortHash(hash);
  const found = code ? await readShortLink(code) : null;
  // What a short link leads to was written by someone else, so it is checked in the same way as a long link.
  const target = fromLiveHash(found ? liveHash(found.uid, found.cubeId) : hash);
  if (!target) {
    return null;
  }
  const { uid, cubeId } = target;
  const document = await readPublicDoc(`users/${uid}/shared/${encodeURIComponent(cubeId)}`);
  return document && fromSharedData(document.data);
}
