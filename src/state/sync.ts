// Syncing between devices at home. Only serve.mjs offers this; on a public site, cubes stay in each browser.
// The server keeps one shared copy. Each device remembers the copy it last saw (the base), so its own changes since
// then can be merged with everyone else's.
import { clean, merge, same } from '../logic/merge.ts';
import type { CubeData } from '../types.ts';
import { createStore } from './create-store.ts';
import { adopt, onEdit, setSyncPoint, sharedData, syncPoint } from './store.ts';

const POLL_MS = 3000, AFTER_EDIT_MS = 250, TIMEOUT_MS = 8000, MAX_ATTEMPTS = 6;

/** A home address: this computer, a numeric address, or a plain computer name. */
export const isHomeAddress = (hostname: string) => /^(localhost|\d+(\.\d+){3}|[^.]+(\.local)?)$/.test(hostname);

/** Tells where the cubes are saved. */
export const saveStatus = createStore('Your cubes are saved in this browser only. Use Export for a backup.');
const ask = (url: string, options?: RequestInit) => fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS), ...options });

/** The server's copy, or the one last seen if it has not changed. */
async function readServer(): Promise<{ rev: string; theirs: CubeData | null }> {
  const { rev, base } = syncPoint();
  const res = await ask(`state?rev=${encodeURIComponent(rev)}`);
  if (res.status === 204) return { rev, theirs: base };
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.json();
  return { rev: body.rev, theirs: body.data ? clean(body.data) : null };
}

/** Sends this device's cubes. Gives false if another device saved in between. */
async function writeServer(rev: string, mine: CubeData): Promise<boolean> {
  const res = await ask('state', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rev, data: mine }) });
  if (res.status === 409) return false;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  setSyncPoint((await res.json()).rev, mine);
  return true;
}

async function exchange(): Promise<void> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const { rev, theirs } = await readServer();
    if (theirs) {
      const merged = merge(syncPoint().base, sharedData(), theirs);
      setSyncPoint(rev, theirs);
      if (!same(merged, sharedData())) adopt(merged);
      if (same(merged, theirs)) return;
    }
    if (await writeServer(rev, sharedData())) return;
  }
}

let running = false, again = false;
async function syncNow(): Promise<void> {
  if (running) { again = true; return; }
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
  if (!isHomeAddress(location.hostname)) return;
  let timer: ReturnType<typeof setTimeout>;
  onEdit(() => { clearTimeout(timer); timer = setTimeout(syncNow, AFTER_EDIT_MS); });
  setInterval(() => { if (!document.hidden) syncNow(); }, POLL_MS);
  document.addEventListener('visibilitychange', syncNow);
  syncNow();
}
