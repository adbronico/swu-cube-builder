// Starts the page, and connects what a person does to the code that handles it.
import { MAIN, RARITIES, SIDE, byId, cards, sets, updated } from './cards.js';
import { askName, closeOnOutsideClick, openDetails, openExport, openImport, openSharedCube, saveCsv, shareCube } from './dialogs.js';
import { clearFilters, filters, setView, toggleSlot } from './filters.js';
import { watchGestures } from './gestures.js';
import { currentPage, drawGrid, followLayout, goTo, gridShown, redrawInPlace, refreshGrid, shownIds } from './grid.js';
import { watchImages } from './images.js';
import { buildPanel, drawPanel, hidePreview, showPreview } from './panel.js';
import * as store from './store.js';
import { startSync } from './sync.js';
import { goalsFor } from './targets.js';
import { $, $$, cap, dot, esc, plural, pressed } from './util.js';

const TYPING_DELAY_MS = 120;

// ---------- filters ----------
const COSTS = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ value: n, label: n === 8 ? '8+' : n }));
const PICKS = {
  set: { title: 'Set', options: sets.map((s) => ({ value: s.code, label: s.code, tip: s.name })) },
  show: { title: 'Show', single: true, options: [{ value: 'in', label: 'In cube' }, { value: 'maybe', label: 'Undecided' }, { value: 'cut', label: 'Ruled out' }] },
  aspect: { title: 'Aspect', options: [...[...MAIN, ...SIDE].map((a) => ({ value: a, label: dot(a) + cap(a) })), { value: 'none', label: 'No aspect' }] },
  outside: { title: 'Outside this cube', options: [{ value: 'any', label: 'Show other cards too', tip: 'Also show cards from the alignment and aspects this cube does not use' }] },
  mode: { title: 'Aspect match', single: true, options: [{ value: 'all', label: 'Has all' }, { value: 'only', label: 'Only these' }] },
  cost: { title: 'Cost', options: COSTS },
  rarity: { title: 'Rarity', options: RARITIES.map((r) => ({ value: r, label: cap(r) })) },
};
const pickButton = (pick, { value, label, tip }) => `<button data-pick="${pick}" data-value="${value}"${tip ? ` title="${esc(tip)}"` : ''}>${label}</button>`;

function buildFilters() {
  $('#picks').innerHTML = Object.entries(PICKS).map(([pick, { title, options }]) => {
    const group = `<h2>${title}</h2><div class="chips" role="group" aria-label="${title}">${options.map((o) => pickButton(pick, o)).join('')}</div>`;
    return pick === 'set' ? `${group}<h2>Search</h2><input type="search" id="search" placeholder="Name, text or trait" aria-label="Search name, text or trait">` : group;
  }).join('');
  $('#quick').innerHTML = MAIN.map((a) => `<button data-pick="aspect" data-value="${a}" title="${cap(a)}" aria-label="${cap(a)}">${dot(a)}</button>`).join('');
  $('#quickCost').innerHTML = COSTS.map(({ value, label }) => `<button data-pick="cost" data-value="${value}" aria-label="Cost ${label}">${label}</button>`).join('');
  for (const [id, field] of [['#trait', 'traits'], ['#keyword', 'keywords']]) {
    const words = [...new Set(cards.flatMap((c) => c[field]))].sort();
    $(id).innerHTML = `<option value="">Any</option>${words.map((w) => `<option value="${esc(w)}">${esc(cap(w))}</option>`).join('')}`;
  }
  $('#updated').textContent = `${cards.length} cards, updated ${updated}.`;
}

function togglePick(pick, value) {
  const picked = filters.picks[pick], wasOn = picked.has(value);
  if (PICKS[pick].single) picked.clear();
  if (wasOn) picked.delete(value); else picked.add(value);
  drawGrid();
}

function watchFilters() {
  let typing;
  $('#search').oninput = (e) => {
    filters.text = e.target.value;
    clearTimeout(typing);
    typing = setTimeout(drawGrid, TYPING_DELAY_MS);
  };
  $('#search').onkeydown = (e) => { if (e.key === 'Enter') e.target.blur(); }; // puts a phone's keyboard away
  for (const field of ['trait', 'keyword', 'sort']) $(`#${field}`).onchange = (e) => { filters[field] = e.target.value; drawGrid(); };
  $('#type').onchange = (e) => { setView(e.target.value); drawGrid(); };
  $('#clear').onclick = () => {
    clearFilters();
    for (const id of ['#search', '#trait', '#keyword']) $(id).value = '';
    drawGrid();
  };
}

// ---------- tabs, on the phone layout ----------
function openTab(tab) {
  document.body.dataset.tab = tab;
  for (const b of $$('[data-tab]:is(button)')) pressed(b, b.dataset.tab === tab);
  if (tab === 'cards') gridShown();
}

// ---------- buttons ----------
const ACTIONS = {
  new: () => askName('New cube', 'New cube', store.newCube),
  rename: () => askName('Rename cube', store.cube().name, store.renameCube),
  copy: store.copyCube,
  delete: store.deleteCube,
  import: openImport,
  export: openExport,
  csv: saveCsv,
  share: shareCube,
  undo: store.undo,
  addAll: () => { const ids = shownIds((id) => !store.inCube(id) && !store.isOut(id)); store.addCards(ids, `Added ${plural(ids.length, 'card')}`); },
  removeAll: () => { const ids = shownIds(store.inCube); store.removeCards(ids, `Removed ${plural(ids.length, 'card')}`); },
  saveChoices: () => {
    store.saveChoices(`Hid ${plural(store.unsavedOut(), 'ruled-out card')}`);
    if (filters.picks.show.size) redrawInPlace();
  },
};

// What a click on a button does, by the data attribute it carries.
const CLICKS = {
  action: (action) => ACTIONS[action](),
  tab: openTab,
  pick: (pick, { value }) => togglePick(pick, value),
  view: (view) => { setView(view); drawGrid(); $(`[data-view=${view}]`)?.focus(); },
  slot: (slot) => { toggleSlot(slot); drawGrid(); if (filters.slot) openTab('cards'); },
  turn: (step) => goTo(currentPage() + Number(step)),
  players: (n) => store.setGoals(goalsFor(Number(n)), `Targets set for ${n} players`),
  side: store.toggleSide,
  aspect: store.toggleAspect,
};

function watchClicks() {
  document.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    const kind = Object.keys(CLICKS).find((key) => key in button.dataset), tile = button.closest('.tile');
    if (kind) CLICKS[kind](button.dataset[kind], button.dataset);
    else if (button.matches('.pick')) store.cycleCard(tile.dataset.id);
    else if (button.matches('.info')) openDetails(tile.dataset.id);
    else if (button.matches('.line')) store.toggleCard(button.dataset.id);
  });
  $('#grid').addEventListener('contextmenu', (e) => {
    const tile = e.target.closest('.tile');
    if (tile) { e.preventDefault(); openDetails(tile.dataset.id); }
  });
  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.key !== 'z' || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    e.preventDefault();
    store.undo();
  });
}

function watchPanel() {
  $('#cubes').onchange = (e) => store.openCube(Number(e.target.value));
  $('#goals').onchange = (e) => store.setGoal(e.target.dataset.goal, Math.min(9999, Math.max(0, Math.round(Number(e.target.value)) || 0)));
  $('#rareBases').onchange = (e) => store.setRareBases(e.target.checked);
  $('#uncapLeaders').onchange = (e) => store.setUncapLeaders(e.target.checked);
  $('#themes').onchange = (e) => {
    const { theme } = e.target.closest('.theme').dataset, word = e.target.value.trim();
    store.setTheme(theme, word);
    if (filters.slot !== `theme:${theme}`) return;
    if (!word) filters.slot = null;
    drawGrid();
  };
  $('#themeBox').addEventListener('toggle', (e) => {
    store.setShowThemes(e.target.open);
    if (!e.target.open && filters.slot?.startsWith('theme')) { filters.slot = null; drawGrid(); }
  });
  $('#page').onchange = (e) => { goTo((Math.round(Number(e.target.value)) || 1) - 1); e.target.value = currentPage() + 1; };
  $('#list').addEventListener('mouseover', (e) => {
    const line = e.target.closest('.line');
    if (line) showPreview(byId.get(line.dataset.id), line.getBoundingClientRect().top);
  });
  $('#list').addEventListener('mouseleave', hidePreview);
}

// ---------- start ----------
buildFilters();
buildPanel();
watchImages();
followLayout();
watchFilters();
watchClicks();
watchPanel();
watchGestures();
closeOnOutsideClick();
store.on('change', (what) => { drawPanel(); refreshGrid(what); });
store.followOtherTabs();
openTab('cards');
drawPanel();
drawGrid();
startSync();

const openLink = () => openSharedCube(() => openTab('cube'));
window.addEventListener('hashchange', openLink);
openLink();
