// Turning a live link on and off. Saving the cube updates what it shows: see cloud.ts.
import { fromSharedData, liveHash, toSharedDoc, type SharedDoc } from '../logic/live-links.ts';
import type { Cube } from '../types.ts';
import { checkCloud, currentDrive, getPoint } from './cloud.ts';
import { readPublicDoc } from './public-docs.ts';

function account() {
  const drive = currentDrive();
  const point = getPoint();
  if (!drive || !point) {
    throw new Error('Nobody is signed in');
  }
  return { drive, point };
}

/** How a cube is shared, or null if it is not. */
export async function readLiveLink(cubeId: string): Promise<{ withNotes: boolean } | null> {
  const docs = await account().drive.readShared();
  return docs.find(({ id }) => id === cubeId) ?? null;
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

/** Lets everyone with the link see the cube as it was last saved to the account. */
export async function shareLive(cubeId: string, withNotes: boolean): Promise<void> {
  const copy = await copyOf(cubeId, withNotes);
  await account().drive.share(copy);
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

export const stopSharing = (cubeId: string) => account().drive.stopSharing(cubeId);

/** The part of the address that leads to one of this person's cubes. */
export const liveHashOf = (cubeId: string) => liveHash(account().point.uid, cubeId);

/** Reads someone's shared cube, or gives null if it is not shared. */
export async function readSharedCube(
  uid: string,
  cubeId: string,
): Promise<{ cube: Cube; missed: number } | null> {
  const document = await readPublicDoc(`users/${uid}/shared/${encodeURIComponent(cubeId)}`);
  return document && fromSharedData(document.data);
}
