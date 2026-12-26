// Turning a live link on and off. Saving the cube updates what it shows: see cloud.ts.
import { fromSharedData, liveHash, toSharedDoc } from '../logic/live-links.ts';
import type { Cube } from '../types.ts';
import { currentDrive, getPoint } from './cloud.ts';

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

/** Lets everyone with the link see the cube as it was last saved to the account. */
export async function shareLive(cubeId: string, withNotes: boolean): Promise<void> {
  const { drive, point } = account();
  const cube = point.base.cubes.find(({ id }) => id === cubeId);
  if (!cube) {
    throw new Error('This cube is not in the account');
  }
  const doc = toSharedDoc(cube, point.revs[cubeId], withNotes);
  await drive.writeShared({ write: [doc], remove: [] });
}

export const stopSharing = (cubeId: string) =>
  account().drive.writeShared({ write: [], remove: [cubeId] });

/** The part of the address that leads to one of this person's cubes. */
export const liveHashOf = (cubeId: string) => liveHash(account().point.uid, cubeId);

// ---------- for visitors ----------
const TIMEOUT_MS = 20_000;

/**
 * Reads someone's shared cube, or gives null if it is not shared. It asks the database directly, so that visitors do not
 * have to load all of Firebase.
 */
export async function readSharedCube(
  uid: string,
  cubeId: string,
): Promise<{ cube: Cube; missed: number } | null> {
  const { projectId } = JSON.parse(import.meta.env.VITE_FIREBASE_CONFIG ?? '{}');
  if (!projectId) {
    throw new Error('This version of the page has no accounts');
  }
  const documents = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
  const response = await fetch(`${documents}/users/${uid}/shared/${encodeURIComponent(cubeId)}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`The database answered ${response.status}`);
  }
  const document = await response.json();
  return fromSharedData(String(document?.fields?.data?.stringValue));
}
