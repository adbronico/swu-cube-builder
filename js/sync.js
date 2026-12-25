// Syncing between devices at home. Only serve.mjs offers this; on a public site, cubes stay in each browser.
// The server keeps one shared copy. Each device remembers the copy it last saw (the base), so its own changes since
// then can be merged with everyone else's.
import { clean, merge, same } from './merge.js';
import { adopt, on, setSyncPoint, shared, syncPoint } from './store.js';
import { $ } from './util.js';

const POLL_MS = 3000, AFTER_EDIT_MS = 250, TIMEOUT_MS = 8000, MAX_ATTEMPTS = 6;

/** A home address: this computer, a numeric address, or a plain computer name. */
export const isHomeAddress = (hostname) => /^(localhost|\d+(\.\d+){3}|[^.]+(\.local)?)$/.test(hostname);

const say = (text) => { if ($('#saved').textContent !== text) $('#saved').textContent = text; };
const ask = (url, options) => fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS), ...options });

/** The server's copy, or the one last seen if it has not changed. */
async function readServer() {
  const { rev, base } = syncPoint();
  const res = await ask(`state?rev=${encodeURIComponent(rev)}`);
  if (res.status === 204) return { rev, theirs: base };
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.json();
  return { rev: body.rev, theirs: body.data && clean(body.data) };
}

/** Sends this device's cubes. Gives false if another device saved in between. */
async function writeServer(rev, mine) {
  const res = await ask('state', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rev, data: mine }) });
  if (res.status === 409) return false;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  setSyncPoint((await res.json()).rev, mine);
  return true;
}

async function exchange() {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const { rev, theirs } = await readServer();
    if (document.activeElement?.closest('#goals')) return; // do not redraw a number that is being typed
    if (theirs) {
      const merged = merge(syncPoint().base, shared(), theirs);
      setSyncPoint(rev, theirs);
      if (!same(merged, shared())) adopt(merged);
      if (same(merged, theirs)) return;
    }
    if (await writeServer(rev, shared())) return;
  }
}

let running = false, again = false;
async function syncNow() {
  if (running) { again = true; return; }
  running = true;
  try {
    do {
      again = false;
      await exchange();
    } while (again);
    say('Synced with your other devices.');
  } catch {
    say('Not connected. Changes are kept on this device until the server is back.');
  } finally {
    running = false;
  }
}

export function startSync() {
  if (!isHomeAddress(location.hostname)) return;
  let timer;
  on('edit', () => { clearTimeout(timer); timer = setTimeout(syncNow, AFTER_EDIT_MS); });
  setInterval(() => { if (!document.hidden) syncNow(); }, POLL_MS);
  document.addEventListener('visibilitychange', syncNow);
  syncNow();
}
