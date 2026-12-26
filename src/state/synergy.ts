// The synergy groups that everyone can use. Editors change them on a page of their own: see synergy-draft.ts.
import { cleanGroups, type SynergyGroup } from '../logic/synergy.ts';
import { createStore } from './create-store.ts';
import { hasDatabase, readPublicDoc } from './public-docs.ts';

const KEY = 'swu-cube-builder-synergy';
const PATH = 'site/synergy';

export const synergyStore = createStore<SynergyGroup[]>(readCopy());

/** The groups as this browser last saw them, to have them at once, and without a connection. */
function readCopy(): SynergyGroup[] {
  try {
    return cleanGroups(JSON.parse(localStorage.getItem(KEY) ?? '[]'));
  } catch {
    return [];
  }
}

/** Shows these groups from now on. */
export function showGroups(groups: SynergyGroup[]): void {
  synergyStore.set(groups);
  try {
    localStorage.setItem(KEY, JSON.stringify(groups));
  } catch {
    // Storage is full. The groups are read again on the next visit.
  }
}

/** Reads the groups and the number of their last save. */
export async function readGroups(): Promise<{ rev: number; groups: SynergyGroup[] }> {
  const document = await readPublicDoc(PATH);
  return document
    ? { rev: document.rev, groups: cleanGroups(JSON.parse(document.data)) }
    : { rev: 0, groups: [] };
}

export async function loadGroups(): Promise<void> {
  if (!hasDatabase()) {
    return;
  }
  try {
    showGroups((await readGroups()).groups);
  } catch (error) {
    console.warn('Reading the synergy groups failed:', error); // the ones from the last visit stay
  }
}
