// The cube panel: targets, counts and the list of cards in the cube.
import { MAIN, SIDE, cards, cardsOf, sorter } from './cards.js';
import { filters, inSlot, onAspect } from './filters.js';
import { cardImage } from './images.js';
import { canUndo, cube, cubeNames, currentIndex, draftsRareBases, isPackCard, primaries, showThemes, sides } from './store.js';
import { LEADERS_DEALT, PAIRS, THEMES, draftFormat, goalsFor, mixGoals, onAspectGoal, rowGoals, shareOf, themeGoals } from './targets.js';
import { $, $$, cap, dot, esc, listOf, plural, pressed } from './util.js';

const CURVE_HEIGHT = 42;
const ROW_NAMES = { multi: 'Two or more', none: 'No primary' };
const LIST_GROUPS = [
  ['Leaders', (c) => c.type === 'leader'],
  ['Common bases', (c) => c.kind === 'base'],
  ['Rare bases', (c) => c.kind === 'rareBase'],
  ['Units', (c) => c.type === 'unit'],
  ['Events', (c) => c.type === 'event'],
  ['Upgrades', (c) => c.type === 'upgrade'],
];

// ---------- pieces ----------
const bar = (n, goal) => `<span class="track"><i style="width: ${goal ? Math.min(100, n / goal * 100) : 0}%"></i></span>`;
const progress = (n, goal) => (n > goal ? 'over' : n && n === goal ? 'done' : n ? '' : 'zero');

/** A count in a table, which shows its cards when clicked. Without a goal it is only a count. */
function countCell(mine, slot, name, goal) {
  const n = mine.filter((c) => inSlot(c, slot)).length, hasGoal = goal !== undefined;
  const look = hasGoal ? progress(n, goal) : n ? '' : 'zero';
  return `<td><button data-slot="${slot}" aria-pressed="${filters.slot === slot}" aria-label="${name}: ${n}${hasGoal ? ` of ${goal}` : ''}" class="${look}">${n}${goal ? ` / ${goal}` : ''}</button></td>`;
}
const table = (head, rows) => `<table><thead><tr><th></th>${head}</tr></thead><tbody>${rows.join('')}</tbody></table>`;

/** A table with a column for each aspect in use, and for any other aspect that has a card in it anyway. */
function aspectTable(mine, rows) {
  const columns = MAIN.filter((a) => primaries().includes(a) || rows.some(({ slot }) => mine.some((c) => inSlot(c, slot(a)))));
  return table(columns.map((a) => `<th title="${cap(a)}">${dot(a)}</th>`).join(''), rows.map(({ name, slot, goal }) => `<tr><th>${name}</th>${
    columns.map((a) => countCell(mine, slot(a), `${cap(a)} ${name}`, goal === undefined ? undefined : shareOf(goal, primaries(), a))).join('')}</tr>`));
}

// ---------- sections ----------
function drawGoals(mine, packCards) {
  const { goals, uncapLeaders } = cube(), leaders = mine.filter((c) => c.kind === 'leader').length;
  const row = (key, name, n) => `<div class="goal"><span>${name}</span>${bar(n, goals[key])}<span class="${goals[key] && n > goals[key] ? 'over' : ''}">${n} /</span>
    <input type="number" min="0" max="9999" value="${goals[key]}" data-goal="${key}" aria-label="${name} target"></div>`;
  $('#goals').innerHTML = (uncapLeaders ? `<div class="goal"><span>Leaders</span><span></span><span>${leaders}</span><span class="dim">no cap</span></div>` : row('leader', 'Leaders', leaders))
    + row('main', draftsRareBases() ? 'Draft packs' : 'Main deck', packCards.length);
  for (const b of $$('[data-players]')) {
    const preset = goalsFor(Number(b.dataset.players));
    pressed(b, Object.keys(preset).every((key) => preset[key] === goals[key]));
  }
  const { packs, size } = draftFormat(goals), filled = Math.floor(packCards.length / size);
  const seats = Math.floor(Math.min(leaders / LEADERS_DEALT, filled / packs)), unknown = cube().cards.length - mine.length;
  $('#seats').innerHTML = `${filled} of ${Math.floor(goals.main / size)} packs of ${size} filled.<br>
    Enough for ${plural(seats, 'player')}: ${packs} packs and ${LEADERS_DEALT} dealt leaders each, for decks of 30 or more.
    ${unknown ? `<br><span class="over">${plural(unknown, 'card')} in this cube ${unknown === 1 ? 'is' : 'are'} not in the current card list.</span>` : ''}`;
}

function drawAspects(packCards) {
  const { goals } = cube();
  const rows = [...MAIN.filter((a) => primaries().includes(a) || packCards.some((c) => c.row === a)), 'multi', 'none'];
  $('#matrix').innerHTML = table('<th>Heroism</th><th>Villainy</th><th>Neither</th><th>Total</th>', rows.map((row) => {
    const goal = rowGoals(goals, row, primaries(), sides()), total = packCards.filter((c) => c.row === row).length;
    const name = ROW_NAMES[row] ?? cap(row);
    return `<tr><th>${MAIN.includes(row) ? dot(row) : ''}${name}</th>
      ${[...SIDE, 'neutral'].map((col) => countCell(packCards, `main:${row}:${col}`, `${name}, ${col}`, goal?.[col])).join('')}
      <td class="${goal ? progress(total, goal.total) : ''}">${total}${goal?.total ? `/${goal.total}` : ''}</td></tr>`;
  }));
}

function drawLeaders(mine) {
  const { goals, uncapLeaders } = cube(), isUsed = (side) => sides().includes(side);
  const goal = (side) => (uncapLeaders ? undefined : isUsed(side) ? goals.leader / sides().length : 0);
  const shown = SIDE.filter((side) => isUsed(side) || mine.some((c) => c.kind === 'leader' && c.col === side));
  $('#leaders').innerHTML = aspectTable(mine, shown.map((side) => ({ name: cap(side), slot: (a) => `leader:${a}:${side}`, goal: goal(side) })));
  $('#uncapLeaders').checked = uncapLeaders;
}

/** Bases have no targets: the pool can be any size. */
function drawBases(mine) {
  const common = mine.filter((c) => c.kind === 'base').length, rare = mine.filter((c) => c.kind === 'rareBase').length;
  $('#bases').innerHTML = aspectTable(mine, [{ name: 'Common', slot: (a) => `base:${a}` }, { name: 'Rare', slot: (a) => `rareBase:${a}` }]);
  $('#rareBases').checked = draftsRareBases();
  $('#basesNote').textContent = draftsRareBases()
    ? `${plural(common, 'common base')} for anyone to use. ${plural(rare, 'rare base')} in the draft packs, counted with the main deck cards of the same aspect.`
    : `${plural(common + rare, 'base')} for anyone to use.`;
}

function drawMix(packCards) {
  const { goals } = cube();
  const row = ([kind, name]) => {
    const n = packCards.filter((c) => inSlot(c, kind)).length, [low, high] = mixGoals(goals, kind);
    const look = high && n ? (n > high ? 'over' : n >= low ? 'done' : '') : '';
    return `<button class="mix" data-slot="${kind}" aria-pressed="${filters.slot === kind}"><span>${name}</span>${bar(n, low)}<span class="${look}">${n} / ${high ? `${low}–${high}` : `about ${low}`}</span></button>`;
  };
  // The average over every pair of aspects and side the cube allows.
  const pairs = primaries().length > 1 ? PAIRS.map((p) => p.split('|')).filter((p) => p.every((a) => primaries().includes(a))) : [primaries()];
  const decks = sides().flatMap((side) => pairs.map((pair) => packCards.filter((c) => onAspect(c, pair, side)).length));
  const playable = Math.round(decks.reduce((a, b) => a + b, 0) / decks.length), goal = onAspectGoal(goals, primaries(), sides());
  const percent = (n, of) => (of ? ` (${Math.round(n / of * 100)}%)` : '');
  $('#mix').innerHTML = `${[['unit', 'Units'], ['space', 'In space'], ['removal', 'Removal']].map(row).join('')}
    <div class="dim note">On-aspect for a ${pairs[0].length > 1 ? 'two-primary' : 'one-primary'} deck: ${playable}${percent(playable, packCards.length)}, target ${goal}${percent(goal, goals.main)}</div>`;
}

function drawThemes(main) {
  const [low, high] = themeGoals(cube().goals), used = [...primaries(), ...sides()];
  for (const row of $$('.theme')) {
    const { theme } = row.dataset, input = row.querySelector('input'), button = row.querySelector('button');
    const word = cube().themes[theme] ?? '', n = main.filter((c) => inSlot(c, `theme:${theme}`)).length;
    row.hidden = !theme.split('|').every((a) => used.includes(a));
    if (input !== document.activeElement) input.value = word;
    button.disabled = !word;
    button.textContent = word ? `${n} / ${low}–${high}` : `${low}–${high}`;
    button.className = word && n >= low ? 'done' : '';
    pressed(button, filters.slot === `theme:${theme}`);
  }
}

function drawCurve(main) {
  const counts = Array(9).fill(0);
  for (const c of main) counts[Math.min(c.cost ?? 0, 8)]++;
  const most = Math.max(1, ...counts);
  $('#curve').innerHTML = counts.map((n, cost) => `<div>${n}<i style="height: ${n / most * CURVE_HEIGHT}px"></i>${cost === 8 ? '8+' : cost}</div>`).join('');
}

const line = (card) => `<button class="line" data-id="${esc(card.id)}" aria-label="Remove ${esc(card.name)}" title="${esc(card.name)}: click to remove">
  <span class="cost">${card.type === 'base' ? '' : card.cost ?? ''}</span><span class="pips">${[...new Set(card.aspects)].map(dot).join('')}</span><span class="name">${esc(card.name)}</span><span class="x">✕</span></button>`;
function drawList(mine) {
  const groups = LIST_GROUPS.map(([name, test]) => [name, mine.filter(test).sort(sorter('aspect'))]).filter(([, list]) => list.length);
  $('#list').innerHTML = groups.map(([name, list]) => `<h2 class="group"><span>${name}</span><span>${list.length}</span></h2>${list.map(line).join('')}`).join('')
    || '<p class="dim">Click a card to add it to your cube. Click it again to rule it out, and a third time to undo that.</p>';
  hidePreview();
}

export function drawPanel() {
  const mine = cardsOf(cube().cards), main = mine.filter((c) => c.kind === 'main'), packCards = mine.filter(isPackCard);
  $('#cubes').innerHTML = cubeNames().map((name, i) => `<option value="${i}"${i === currentIndex() ? ' selected' : ''}>${esc(name)}</option>`).join('');
  $('#undo').disabled = !canUndo();
  $('#csv').disabled = $('#share').disabled = !mine.length;
  for (const b of $$('[data-side]')) pressed(b, sides().includes(b.dataset.side));
  for (const b of $$('[data-aspect]')) pressed(b, primaries().includes(b.dataset.aspect));
  drawGoals(mine, packCards);
  drawAspects(packCards);
  drawLeaders(mine);
  drawBases(mine);
  drawMix(packCards);
  drawThemes(main);
  drawCurve(main);
  drawList(mine);
}

/** Fills in the parts of the panel that never change. */
export function buildPanel() {
  const toggle = (attribute) => (a) => `<button data-${attribute}="${a}">${dot(a)}${cap(a)}</button>`;
  $('#align').innerHTML = SIDE.map(toggle('side')).join('');
  $('#aspects').innerHTML = MAIN.map(toggle('aspect')).join('');
  $('#themes').innerHTML = THEMES.map((theme) => {
    const aspects = theme.split('|'), name = listOf(aspects.map(cap));
    return `<div class="theme" data-theme="${theme}"><span title="${name}">${aspects.map(dot).join('')}</span>
      <input list="themeWords" placeholder="Trait, keyword or word" maxlength="40" aria-label="${name} theme">
      <button data-slot="theme:${theme}" aria-label="Show cards for the ${name} theme"></button></div>`;
  }).join('');
  const words = [...new Set(cards.flatMap((c) => [...c.traits, ...c.keywords]))].sort();
  $('#themeWords').innerHTML = words.map((word) => `<option value="${esc(cap(word))}">`).join('');
  $('#themeBox').open = showThemes();
}

// ---------- the picture beside a hovered card in the list ----------
const PREVIEW_HEIGHT = 410;
export function showPreview(card, top) {
  const box = $('#preview');
  if (box.dataset.id !== card.id) { box.dataset.id = card.id; box.innerHTML = cardImage(card); }
  box.hidden = false;
  box.style.top = `${Math.max(10, Math.min(innerHeight - PREVIEW_HEIGHT, top - 150))}px`;
}
export const hidePreview = () => { $('#preview').hidden = true; };
