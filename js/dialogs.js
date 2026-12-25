// Everything that opens in a window over the page.
import { byId, code } from './cards.js';
import { cardImage, statsOf } from './images.js';
import { FORMATS, readList } from './lists.js';
import { cubeFromHash, cubeToHash, isCubeHash } from './share.js';
import { addCards, addCube, bringBack, cube, inCube, isOut, isRemoval, ruleOut, setRemoval, toggleCard } from './store.js';
import { toast } from './toast.js';
import { $, cap, esc, plural } from './util.js';

/** Opens the dialog with new contents. Buttons marked data-close close it, after running their action if they have one. */
function openDialog(html, actions = {}) {
  const dialog = $('#dialog');
  dialog.innerHTML = html;
  for (const b of dialog.querySelectorAll('[data-close]')) b.onclick = () => { dialog.close(); actions[b.dataset.close]?.(); };
  if (!dialog.open) dialog.showModal();
  return dialog;
}

/** Clicking outside a dialog closes it. */
export function closeOnOutsideClick() {
  const dialog = $('#dialog');
  dialog.addEventListener('mousedown', (e) => {
    const box = dialog.getBoundingClientRect();
    const inside = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
    if (e.target === dialog && !inside) dialog.close();
  });
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; } // not allowed on plain http
}

export function openDetails(id) {
  const card = byId.get(id);
  const facts = [cap(card.type), card.arena && cap(card.arena), card.cost !== null && `Cost ${card.cost}`, statsOf(card),
    card.upgrade && `+${card.upgrade[0]} / +${card.upgrade[1]} as upgrade`, card.unique && 'Unique', card.rarity && cap(card.rarity)].filter(Boolean).join(' · ');
  const rules = [card.text, card.backText && `Deployed: ${card.backText}`, card.extraText].filter(Boolean);
  const dialog = openDialog(`<div class="details">
    <div class="art">${cardImage(card)}${card.type === 'leader' ? cardImage(card, true) : ''}</div>
    <div class="copy">
      <h3>${esc(card.title)}</h3><div class="dim">${esc(card.subtitle)}</div>
      <p>${esc(facts)}<br><span class="dim">${esc(card.aspects.map(cap).join(', ') || 'No aspect')}<br>${esc(card.traits.map(cap).join(', '))}</span></p>
      ${rules.map((text) => `<p class="rules">${esc(text)}</p>`).join('')}
      <p class="dim">${card.printings.map(code).join(', ')}</p>
      ${card.kind === 'main' ? `<label><input type="checkbox" id="removal"${isRemoval(card) ? ' checked' : ''}> Counts as removal</label>` : ''}
      <div class="end">
        <button data-close="toggle">${inCube(id) ? 'Remove from cube' : 'Add to cube'}</button>
        <button data-close="out">${isOut(id) ? 'Bring back' : 'Rule out'}</button>
        <button data-close>Close</button>
      </div>
    </div></div>`, { toggle: () => toggleCard(id), out: () => (isOut(id) ? bringBack(id) : ruleOut(id)) });
  const removal = dialog.querySelector('#removal');
  if (removal) removal.onchange = () => setRemoval(id, removal.checked);
}

export function askName(title, value, done) {
  const dialog = openDialog(`<form><h3>${esc(title)}</h3>
    <input id="name" aria-label="Cube name" value="${esc(value)}" required maxlength="80">
    <div class="end"><button type="button" data-close>Cancel</button><button>Save</button></div></form>`);
  const input = dialog.querySelector('#name');
  input.select();
  dialog.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    const name = input.value.trim();
    if (name) { dialog.close(); done(name); }
  };
}

// ---------- files ----------
function download(format, text) {
  const link = document.createElement('a'), mark = format === 'csv' ? '\ufeff' : ''; // makes Excel read accents correctly
  link.href = URL.createObjectURL(new Blob([mark + text]));
  link.download = `${cube().name.replace(/[^\w -]/g, '').trim() || 'cube'}.${format}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
export function saveCsv() {
  download('csv', FORMATS.csv.write(cube()));
  toast('Saved as CSV');
}

export function openExport() {
  const dialog = openDialog(`<h3>Export ${esc(cube().name)}</h3>
    <select id="format" aria-label="Format">${Object.entries(FORMATS).map(([key, { label }]) => `<option value="${key}">${label}</option>`).join('')}</select>
    <textarea readonly aria-label="Exported cube"></textarea>
    <div class="end"><button data-close>Close</button><button id="copy">Copy</button><button id="download">Download</button></div>`);
  const format = dialog.querySelector('#format'), text = dialog.querySelector('textarea'), copy = dialog.querySelector('#copy');
  const fill = () => { text.value = FORMATS[format.value].write(cube()); copy.textContent = 'Copy'; };
  format.onchange = fill;
  fill();
  copy.onclick = async () => {
    if (await copyText(text.value)) copy.textContent = 'Copied';
    else { text.select(); copy.textContent = document.execCommand('copy') ? 'Copied' : 'Press Ctrl+C'; } // the only way on plain http
  };
  dialog.querySelector('#download').onclick = () => download(format.value, text.value);
}

export function openImport() {
  const dialog = openDialog(`<h3>Import cards</h3>
    <div class="dim">Paste one card per line, as a name (Luke Skywalker | Faithful Friend) or a set code (SOR_005),<br>or a JSON backup. Duplicates are kept once.</div>
    <textarea aria-label="Cards to import"></textarea><input type="file" accept=".txt,.json" aria-label="Open a file">
    <div id="missed" class="over"></div>
    <div class="end"><button data-close>Close</button><button data-import="new">Import as new cube</button><button data-import="add">Add to this cube</button></div>`);
  const text = dialog.querySelector('textarea'), file = dialog.querySelector('input'), report = dialog.querySelector('#missed');
  file.onchange = async () => { if (file.files[0]) text.value = await file.files[0].text(); };
  const read = (into) => {
    const { cube: found, missed } = readList(text.value), n = found.cards.length;
    if (n && into === 'add') addCards(found.cards, `Imported ${plural(n, 'card')}`);
    else if (n) addCube(found, `Imported ${plural(n, 'card')}`);
    if (n && !missed.length) { dialog.close(); return; }
    // What was not found stays in the box, to be corrected and imported again.
    text.value = missed.map(({ line }) => line).join('\n');
    report.textContent = missed.length ? `Imported ${n}. Not found:\n${missed.map(({ line, versions }) => line + (versions ? ` (${versions} versions: add the subtitle)` : '')).join('\n')}` : 'Nothing to import yet.';
  };
  for (const b of dialog.querySelectorAll('[data-import]')) b.onclick = () => read(b.dataset.import);
}

// ---------- share links ----------
export async function shareCube() {
  const link = location.href.split('#')[0] + cubeToHash(cube());
  if (await copyText(link)) { toast('Link copied. Whoever opens it gets their own copy.'); return; }
  const text = openDialog(`<h3>Share this cube</h3><div class="dim">Whoever opens this link gets their own copy.</div>
    <textarea readonly aria-label="Link"></textarea><div class="end"><button data-close>Close</button></div>`).querySelector('textarea');
  text.value = link;
  text.select();
}

/** If the page was opened from a share link, offers to add that cube. */
export function openSharedCube(whenAdded) {
  if (!isCubeHash(location.hash)) return;
  const shared = cubeFromHash(location.hash);
  history.replaceState(null, '', location.pathname + location.search);
  if (!shared) { toast('That cube link is incomplete or damaged.'); return; }
  const { cube: theirs, missed } = shared;
  openDialog(`<h3>${esc(theirs.name)}</h3>
    <div>Someone shared this cube of ${plural(theirs.cards.length, 'card')} with you.${missed ? ` ${missed} more ${missed === 1 ? 'is' : 'are'} not in this card list.` : ''}<br>
    <span class="dim">Adding it makes your own copy. Your other cubes stay as they are.</span></div>
    <div class="end"><button data-close>Not now</button><button data-close="add">Add a copy</button></div>`, { add: () => { addCube(theirs, `Added ${theirs.name}`); whenAdded(); } });
}
