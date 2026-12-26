// The groups while an editor works on them. Others see the changes once they are saved.
import { same } from '../logic/merge.ts';
import { cleanGroups, type SynergyGroup } from '../logic/synergy.ts';
import { loadFirebase } from './account.ts';
import { createStore } from './create-store.ts';
import type { PublicDoc } from './public-docs.ts';
import { readGroups, showGroups } from './synergy.ts';

const MAX_UNDO = 100;
/** The access rules refuse more. */
const MAX_SIZE = 300_000;

export interface SynergyDraft {
  /** The number of the save that this started from. */
  rev: number;
  saved: SynergyGroup[];
  groups: SynergyGroup[];
  /** What Undo goes back to, oldest first. */
  past: SynergyGroup[][];
  /** What the last change was, if it was typing. All of the typing in a field is undone together. */
  typingIn: string | null;
  /** What was sent since that save. It may have arrived without this browser hearing of it. */
  sent: SynergyGroup[][];
}
/** Null until the groups were read. */
export const draftStore = createStore<SynergyDraft | null>(null);

export const isUnsaved = (draft: SynergyDraft | null) =>
  draft !== null && !same(draft.groups, draft.saved);

/** Starts from the newest groups, unless there are changes here that were not saved. */
export async function startDraft(): Promise<void> {
  if (isUnsaved(draftStore.get())) {
    return;
  }
  const { rev, groups } = await readGroups();
  if (!isUnsaved(draftStore.get())) {
    draftStore.set({ rev, saved: groups, groups, past: [], typingIn: null, sent: [] });
  }
}

/** Changes the groups. While someone is typing, give the name of the field. */
export function editDraft(
  change: (groups: SynergyGroup[]) => SynergyGroup[],
  typingIn: string | null = null,
): void {
  const draft = draftStore.get();
  if (!draft) {
    return;
  }
  const continues = typingIn !== null && typingIn === draft.typingIn;
  const past = continues ? draft.past : [...draft.past, draft.groups].slice(-MAX_UNDO);
  draftStore.set({ ...draft, groups: change(draft.groups), past, typingIn });
}
export const editGroup = (
  id: string,
  change: (item: SynergyGroup) => SynergyGroup,
  typingIn: string | null = null,
) => editDraft((groups) => groups.map((item) => (item.id === id ? change(item) : item)), typingIn);

export function undoDraft(): void {
  const draft = draftStore.get();
  const groups = draft?.past.at(-1);
  if (draft && groups) {
    draftStore.set({ ...draft, groups, past: draft.past.slice(0, -1), typingIn: null });
  }
}

/** Where the groups are kept. The tests use a stand-in. */
interface GroupsDrive {
  read: typeof readGroups;
  /** Gives false, and saves nothing, if there is a newer save already. */
  save: (document: PublicDoc) => Promise<boolean>;
}
const database: GroupsDrive = {
  read: readGroups,
  save: async (document) => (await loadFirebase()).saveGroups(document),
};

/** Sends the groups. Gives false if someone else saved first. */
async function send(groups: SynergyGroup[], { read, save }: GroupsDrive): Promise<boolean> {
  const draft = draftStore.get()!;
  const next = { rev: draft.rev + 1, data: JSON.stringify(groups) };
  const sent = [...draft.sent, groups];
  draftStore.set({ ...draft, sent }); // before the wait, as its answer may never come
  if (await save(next)) {
    return true;
  }

  // The newer save may be this editor's own, whose answer was lost. Then go on from there.
  const newest = await read();
  if (newest.rev !== next.rev || !sent.some((own) => same(own, newest.groups))) {
    return false;
  }
  draftStore.set({ ...draftStore.get()!, rev: newest.rev, saved: newest.groups, sent: [groups] });
  return save({ ...next, rev: newest.rev + 1 });
}

/** Saves the groups for everyone. Gives what went wrong, or null. */
export async function saveDraft(drive = database): Promise<string | null> {
  const draft = draftStore.get();
  if (!draft) {
    return null;
  }
  const groups = cleanGroups(draft.groups);
  if (JSON.stringify(groups).length > MAX_SIZE) {
    return 'There is no room for this many cards. Take some out, and save again.';
  }

  try {
    if (!(await send(groups, drive))) {
      return 'Someone else changed the groups since you opened this page. Reload it to see them, and make your changes again.';
    }
  } catch (error) {
    console.warn('Saving the groups failed:', error);
    return 'The groups could not be saved. Check your connection, and try again.';
  }

  // Keep what was changed while it was saving.
  const now = draftStore.get()!;
  const current = now.groups === draft.groups ? groups : now.groups;
  draftStore.set({ ...now, rev: now.rev + 1, saved: groups, groups: current, sent: [] });
  showGroups(groups);
  return null;
}
