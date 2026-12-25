// Syncing between devices at home. Only scripts/serve.ts offers this. The public site has accounts instead: see cloud.ts.
// The server keeps one shared copy. Each device remembers the copy it last saw (the base), so its own changes since
// then can be merged with everyone else's.
import { clean, merge, same } from '../logic/merge.ts';
import type { CubeData } from '../types.ts';
import { saveStatus } from './save-status.ts';
import { adopt, catchUp, onEdit, setSyncPoint, sharedData, syncPoint } from './store.ts';

const POLL_MS = 3000;
const AFTER_EDIT_MS = 250;
const TIMEOUT_MS = 8000;
const MAX_ATTEMPTS = 6;

/** A home address: this computer, a numeric address, or a plain computer name. */
export const isHomeAddress = (hostname: string) =>
  /^(localhost|\d+(\.\d+){3}|[^.]+(\.local)?)$/.test(hostname);

const ask = (url: string, options?: RequestInit) =>
  fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS), ...options });

/** The server's copy, or the one last seen if it has not changed. */
async function readServer(): Promise<{ rev: string; theirs: CubeData | null }> {
  const { rev, base } = syncPoint();
  const response = await ask(`state?rev=${encodeURIComponent(rev)}`);
  if (response.status === 204) {
    return { rev, theirs: base };
  }
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const body = await response.json();
  return { rev: body.rev, theirs: body.data ? clean(body.data) : null };
}

/** Sends this device's cubes. Gives false if another device saved in between. */
async function writeServer(rev: string, mine: CubeData): Promise<boolean> {
  const response = await ask('state', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rev, data: mine }),
  });
  if (response.status === 409) {
    return false;
  }
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  setSyncPoint((await response.json()).rev, mine);
  return true;
}

/** Combines the server's cubes with the ones here, and sends the result if the server does not have it yet. */
async function exchange(): Promise<void> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const before = syncPoint().rev;
    const { rev, theirs } = await readServer();
    catchUp();
    if (syncPoint().rev !== before) {
      continue; // another tab synced in between, so this answer may be old
    }
    if (theirs) {
      const merged = merge(syncPoint().base, sharedData(), theirs);
      if (!same(merged, sharedData())) {
        adopt(merged);
      }
      setSyncPoint(rev, theirs); // after the cubes: another tab may read both in between
      if (same(merged, theirs)) {
        return;
      }
    }

    if (await writeServer(rev, sharedData())) {
      return;
    }
  }

  throw new Error('Other devices kept saving first');
}

// Only one sync runs at a time. One that is asked for meanwhile makes the running one go around again.
let running = false;
let again = false;

async function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return;
  }
  running = true;
  try {
    do {
      again = false;
      await exchange();
    } while (again);

    saveStatus.set('Synced with your other devices.');
  } catch {
    saveStatus.set('Not connected. Changes are kept on this device until the server is back.');
  } finally {
    running = false;
  }
}

export function startSync(): void {
  // Several quick changes are sent together.
  let timer: ReturnType<typeof setTimeout>;
  onEdit(() => {
    clearTimeout(timer);
    timer = setTimeout(syncNow, AFTER_EDIT_MS);
  });
  setInterval(() => {
    if (!document.hidden) {
      void syncNow();
    }
  }, POLL_MS);
  document.addEventListener('visibilitychange', syncNow);
  void syncNow();
}
