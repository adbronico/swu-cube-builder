// Reads documents that everyone may see. It asks the database directly, so that visitors do not have to load Firebase.
import type { LiveTarget } from '../logic/live-links.ts';

const TIMEOUT_MS = 20_000;

export interface PublicDoc {
  rev: number;
  data: string;
}

/** Whether this version of the page has a database. */
export const hasDatabase = () => Boolean(import.meta.env?.VITE_FIREBASE_CONFIG);

/** A document's fields as the database sends them, such as { rev: { integerValue: '3' } }. */
type Fields = Record<string, { integerValue?: unknown; stringValue?: unknown } | undefined>;

/** Gives null if there is no such document. */
async function readFields(path: string): Promise<Fields | null> {
  const { projectId } = JSON.parse(import.meta.env?.VITE_FIREBASE_CONFIG ?? '{}');
  if (!projectId) {
    throw new Error('This version of the page has no database');
  }
  const documents = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
  const response = await fetch(`${documents}/${path}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`The database answered ${response.status}`);
  }
  const { fields } = await response.json();
  return fields ?? {};
}

/** Gives null if there is no such document. */
export async function readPublicDoc(path: string): Promise<PublicDoc | null> {
  const fields = await readFields(path);
  return (
    fields && {
      rev: Number(fields.rev?.integerValue ?? 0),
      data: String(fields.data?.stringValue ?? ''),
    }
  );
}

/** Whose cube a short link leads to, or null if there is no such link. */
export async function readShortLink(linkCode: string): Promise<LiveTarget | null> {
  const fields = await readFields(`links/${linkCode}`);
  return (
    fields && {
      uid: String(fields.uid?.stringValue ?? ''),
      cubeId: String(fields.cubeId?.stringValue ?? ''),
    }
  );
}
