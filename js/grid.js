// The list of cards in the middle, one page at a time.
import { MAIN, SIDE, byId, cards, sorter } from './cards.js';
import { VIEWS, dropOverrides, filters, fitsCube, isPutAway, limitNames, limits, matches } from './filters.js';
import { cardImage, imageOf } from './images.js';
import { cube, draftsRareBases, inCube, isHidden, isOut, primaries, sides, unsavedOut } from './store.js';
import { $, $$, esc, listOf, plural, pressed } from './util.js';

const PAGE_SIZE = { pc: 15, phone: 10 };
const PRELOAD_DELAY_MS = 250;

export const phone = matchMedia('(max-width: 1000px)'); // the same width as the phone layout in the styles
const showsBothSides = (card) => card.type === 'leader' && phone.matches;
const isLandscape = (card) => card.kind !== 'main';

let shown = []; // every card in the list, in order
let page = 0;
let drawn = {}; // what the list was drawn for, to tell when it is out of date
let outside = 0, putAway = 0; // cards that match but are held back, for the message on an empty list

const pageSize = () => (phone.matches ? PAGE_SIZE.phone : PAGE_SIZE.pc);
export const lastPage = () => Math.max(0, Math.ceil(shown.length / pageSize()) - 1);
export const currentPage = () => page;
const cardsOn = (n) => shown.slice(n * pageSize(), (n + 1) * pageSize());
export const shownIds = (test) => shown.map((c) => c.id).filter(test);

// ---------- drawing ----------
const label = (card) => card.name + (isOut(card.id) ? ', ruled out' : '');

function tile(card) {
  const both = showsBothSides(card), mark = inCube(card.id) ? ' in' : isOut(card.id) ? ' cut' : '';
  return `<div class="tile${both ? ' both' : ''}${mark}" data-id="${esc(card.id)}">
    <button class="pick${isLandscape(card) ? ' land' : ''}" aria-pressed="${inCube(card.id)}" aria-label="${esc(label(card))}">${cardImage(card)}${both ? cardImage(card, true) : ''}</button>
    <button class="info" aria-label="Details for ${esc(card.name)}">i</button>
  </div>`;
}

function emptyMessage() {
  const held = (text, pick, value, action) => `<br>${text}<br><button data-pick="${pick}" data-value="${value}">${action}</button>`;
  return `<p class="empty">No cards of this type match these filters.
    ${outside ? held(`${outside} more ${outside === 1 ? 'is' : 'are'} hidden because this cube only uses ${listOf(limitNames(drawn.limits))}.`, 'outside', 'any', 'Show them') : ''}
    ${putAway ? held(`${putAway} ruled out.`, 'show', 'cut', 'Show ruled out') : ''}</p>`;
}

function layout() {
  if (!shown.length) return '';
  if (shown.every(showsBothSides)) return 'pair';
  return shown.every((c) => isLandscape(c) && !showsBothSides(c)) ? 'wide' : '';
}

let ahead = [], aheadTimer;
/** Fetches the next page's pictures, so that they are ready before it is turned to. */
function preloadNextPage() {
  clearTimeout(aheadTimer);
  aheadTimer = setTimeout(() => {
    const sources = cardsOn(page + 1).flatMap((c) => (showsBothSides(c) ? [imageOf(c), imageOf(c, true)] : [imageOf(c)]));
    ahead = sources.filter(Boolean).map((src) => Object.assign(new Image(), { src }));
  }, PRELOAD_DELAY_MS);
}

let scrollWhenShown = false;
export function drawPage() {
  // Drop downloads for pages already passed, so holding an arrow key does not hold up the page you stop on.
  for (const img of [...$$('#grid img'), ...ahead]) if (!img.complete) img.removeAttribute('src');
  ahead = [];
  $('#grid').className = layout();
  $('#grid').innerHTML = shown.length ? cardsOn(page).map(tile).join('') : emptyMessage();
  $('#stage').scrollTop = 0;
  scrollWhenShown = !$('#stage').offsetHeight; // a hidden list cannot scroll until its tab is opened
  $('#page').value = page + 1;
  $('#page').max = lastPage() + 1;
  $('#pages').textContent = `of ${lastPage() + 1}`;
  for (const b of $$('[data-turn]')) b.setAttribute('aria-disabled', page === (b.dataset.turn < 0 ? 0 : lastPage()));
  preloadNextPage();
}
export function gridShown() {
  if (scrollWhenShown) $('#stage').scrollTop = 0;
  scrollWhenShown = false;
}

const hiddenKey = () => Object.keys(cube().out).filter(isHidden).sort().join();

let typesShown = '';
/** The card types with their counts: buttons on the PC layout, a menu on the phone layout. */
function drawTypes(hits) {
  const views = Object.entries(VIEWS).map(([key, { label: name, test }]) => ({ key, name, count: hits.filter(test).length }));
  $('#views').innerHTML = views.map(({ key, name, count }) => `<button data-view="${key}" aria-pressed="${key === filters.view}">${name}<span>${count}</span></button>`).join('');
  const options = views.map(({ key, name, count }) => `<option value="${key}">${name} (${count})</option>`).join('');
  if (options !== typesShown) $('#type').innerHTML = typesShown = options; // left alone when nothing changed, as the menu may be open
  $('#type').value = filters.view;
}

/** Applies the filters and starts again at the first page. */
export function drawGrid() {
  drawn = { limits: limits(), alignment: cube().alignment, sides: sides().join(), primaries: primaries().join(), rareBases: draftsRareBases(), hidden: hiddenKey() };
  const found = cards.filter(matches), allowed = found.filter((c) => fitsCube(c, drawn.limits)), hits = allowed.filter((c) => !isPutAway(c));
  const count = (list) => list.filter(VIEWS[filters.view].test).length;
  outside = count(found) - count(allowed);
  putAway = count(allowed) - count(hits);
  shown = hits.filter(VIEWS[filters.view].test).sort(sorter(filters.sort));
  page = 0;
  drawTypes(hits);
  drawPage();
  drawCount();
  for (const b of $$('#quick button')) b.hidden = !primaries().includes(b.dataset.value) && !filters.picks.aspect.has(b.dataset.value);
  for (const b of $$('[data-pick]')) pressed(b, filters.picks[b.dataset.pick].has(b.dataset.value));
  for (const b of $$('[data-slot]')) pressed(b, b.dataset.slot === filters.slot);
}

/** Applies the filters without losing your place in the list. */
export function redrawInPlace() {
  const rest = shown.slice(page * pageSize());
  drawGrid();
  const at = new Map(shown.map((c, i) => [c.id, i])), next = rest.find((c) => at.has(c.id));
  goTo(next ? Math.floor(at.get(next.id) / pageSize()) : lastPage());
}

function drawCount() {
  const chosen = shownIds(inCube).length, out = shownIds(isOut).length, addable = shown.length - out, unsaved = unsavedOut();
  $('#save').textContent = unsaved ? `Save choices (${unsaved})` : 'Save choices';
  $('#save').disabled = !unsaved;
  $('#count').textContent = `${plural(shown.length, 'card')}, ${chosen} in cube${out ? `, ${out} ruled out` : ''}`;
  $('#addAll').textContent = `Add all ${addable}`;
  $('#addAll').disabled = chosen === addable;
  $('#removeAll').textContent = chosen ? `Remove all ${chosen}` : 'Remove all';
  $('#removeAll').disabled = !chosen;
}

/** Brings the list up to date after the cube changed. A pick only re-marks its tile, so that no card moves under the pointer. */
export function refreshGrid({ switched }) {
  const alignmentPicked = cube().alignment !== drawn.alignment && sides().join() !== drawn.sides;
  const aspectsPicked = primaries().join() !== drawn.primaries;
  if (switched) { redrawInPlace(); return; }
  // A newly picked alignment or aspect replaces any filter that was overriding the old one.
  if (alignmentPicked) dropOverrides(SIDE);
  if (aspectsPicked) dropOverrides(MAIN.filter((a) => !primaries().includes(a)));
  if (alignmentPicked || aspectsPicked || JSON.stringify(limits()) !== JSON.stringify(drawn.limits)) { drawGrid(); return; }
  // Choices were saved, rare bases moved between the packs and the pool, or that was undone.
  if (hiddenKey() !== drawn.hidden || draftsRareBases() !== drawn.rareBases) { redrawInPlace(); return; }
  for (const el of $$('.tile')) {
    const { id } = el.dataset, pick = el.querySelector('.pick');
    el.classList.toggle('in', inCube(id));
    el.classList.toggle('cut', isOut(id));
    pressed(pick, inCube(id));
    pick.setAttribute('aria-label', label(byId.get(id)));
  }
  drawCount();
}

// ---------- paging ----------
export function goTo(n) {
  const target = Math.max(0, Math.min(lastPage(), n));
  if (target === page) return;
  page = target;
  drawPage();
}

/** Moves the page counter beside the sort menu on phones, and under the cards otherwise. */
function placeControls() {
  if (phone.matches) $('#top').append($('#pager'), $('#quickCost'));
  else $('main').append($('#pager'));
}
export function followLayout() {
  placeControls();
  phone.addEventListener('change', () => {
    const first = page * (phone.matches ? PAGE_SIZE.pc : PAGE_SIZE.phone); // where the old layout was in the list
    placeControls();
    page = Math.floor(first / pageSize());
    drawPage();
  });
}
