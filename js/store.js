// The saved cubes, and every way to change them. Other files read the open cube from here and listen for changes.
import { MAIN, SIDE, byId } from './cards.js';
import { clean, freshCube, merge, newId, same, starterCube } from './merge.js';
import { isLarge } from './targets.js';
import { toast } from './toast.js';
import { without } from './util.js';

const KEY = 'swu-cube-builder';
const MAX_UNDO = 100;
const NOTHING = { cubes: [], removal: {} };

// Which cube is open, the panel's layout and the sync position stay with this browser. The rest can be shared.
const state = load();
let chosen = new Set(cube().cards);
let undoable = [];

function load() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* nothing usable is saved: start fresh */ }
  const { cubes, removal } = clean(saved);
  if (!cubes.length) cubes.push(starterCube());
  const current = Number.isInteger(saved?.current) && cubes[saved.current] ? saved.current : 0;
  const sync = typeof saved?.sync?.rev === 'string' ? { rev: saved.sync.rev, base: clean(saved.sync.base) } : { rev: '', base: NOTHING };
  return { cubes, current, removal, showThemes: saved?.showThemes === true, sync };
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { toast('Could not save in this browser. Export your cube to keep it.'); }
}

// ---------- listening ----------
const listeners = { change: [], edit: [] };
/** "change": the page must be redrawn, given whether another cube is now open. "edit": a person changed something here. */
export const on = (event, listener) => listeners[event].push(listener);
const emit = (event, detail) => listeners[event].forEach((listener) => listener(detail));

function changed(openBefore) {
  chosen = new Set(cube().cards);
  save();
  emit('change', { switched: cube().id !== openBefore });
}

// ---------- reading ----------
export function cube() { return state.cubes[state.current]; }
export const cubeNames = () => state.cubes.map((q) => q.name);
export const currentIndex = () => state.current;
export const shared = () => clean(state);
export const canUndo = () => undoable.length > 0;
export const inCube = (id) => chosen.has(id);
/** Cards ruled out of the cube are false until "Save choices" is pressed, then true, which hides them. */
export const isOut = (id) => Object.hasOwn(cube().out, id);
export const isHidden = (id) => cube().out[id] === true;
export const unsavedOut = () => Object.values(cube().out).filter((hidden) => !hidden).length;
export const isRemoval = (card) => card.kind === 'main' && (state.removal[card.id] ?? card.looksLikeRemoval);
/** The primary aspects the cube uses. */
export const primaries = () => cube().aspects;
/** Whether rare bases are drafted from the packs, in place of main deck cards, instead of being in the base pool. */
export const draftsRareBases = () => cube().rareBases;
export const isPackCard = (card) => card.kind === 'main' || (card.kind === 'rareBase' && draftsRareBases());

/** Whichever side the cube has more of. */
function mainSide() {
  const count = (side) => cube().cards.filter((id) => byId.get(id)?.col === side).length;
  return count('villainy') > count('heroism') ? 'villainy' : 'heroism';
}
/** The sides the cube allows: as picked, or else both at 8 players and one below that. */
export function sides() {
  const picked = cube().alignment ?? (isLarge(cube().goals) ? 'both' : mainSide());
  return picked === 'both' ? SIDE : [picked];
}

// ---------- changing ----------
/** Makes a change that can be undone. */
function change(edit, message) {
  const before = shared(), open = cube().id;
  edit();
  undoable.push({ before, open, after: shared() });
  undoable = undoable.slice(-MAX_UNDO);
  changed(open);
  emit('edit');
  if (message) toast(message, undo);
}

/** Takes back only what the last change did, so that later changes from another tab or device stay. */
export function undo() {
  const last = undoable.pop();
  if (!last) return;
  adopt(merge(last.after, last.before, shared()), last.open);
  emit('edit');
  toast('Undone');
}

/** Replaces the cubes with another copy of them, keeping a cube open if it is still there. */
export function adopt(data, openId = cube().id) {
  const before = cube().id;
  Object.assign(state, structuredClone(data)); // edits here must never reach the copy kept as last synced
  const i = state.cubes.findIndex((q) => q.id === openId);
  state.current = i >= 0 ? i : Math.min(state.current, state.cubes.length - 1);
  changed(before);
}

export function openCube(index) {
  const before = cube().id;
  state.current = index;
  changed(before);
}

function add(q) { state.current = state.cubes.push(q) - 1; }
export const addCube = (q, message) => change(() => add(q), message);
export const newCube = (name) => addCube(freshCube(name));
export const renameCube = (name) => change(() => { cube().name = name; });
export const copyCube = () => addCube({ ...structuredClone(cube()), id: newId(), name: `${cube().name} copy` }, 'Cube copied');
export function deleteCube() {
  const { name } = cube();
  change(() => {
    state.cubes.splice(state.current, 1);
    if (!state.cubes.length) state.cubes.push(freshCube('My cube'));
    state.current = Math.min(state.current, state.cubes.length - 1);
  }, `Deleted ${name}`);
}

export function addCards(ids, message) {
  change(() => { cube().cards = [...new Set([...cube().cards, ...ids])]; cube().out = without(cube().out, ids); }, message);
}
export function removeCards(ids, message) {
  const drop = new Set(ids);
  change(() => { cube().cards = cube().cards.filter((id) => !drop.has(id)); }, message);
}
export function ruleOut(id) {
  change(() => { cube().cards = cube().cards.filter((x) => x !== id); cube().out[id] = false; });
}
export const bringBack = (id) => change(() => { cube().out = without(cube().out, [id]); });
export const toggleCard = (id) => (inCube(id) ? removeCards([id]) : addCards([id]));
/** Each click moves a card on: undecided, in the cube, ruled out, undecided again. */
export function cycleCard(id) {
  if (inCube(id)) ruleOut(id); else if (isOut(id)) bringBack(id); else addCards([id]);
}
/** Hides the cards that were ruled out. */
export function saveChoices(message) {
  change(() => { cube().out = Object.fromEntries(Object.keys(cube().out).map((id) => [id, true])); }, message);
}

export const setGoal = (key, value) => change(() => { cube().goals[key] = value; });
export function setGoals(goals, message) {
  change(() => {
    const side = sides().length === 1 ? sides()[0] : mainSide();
    cube().goals = goals;
    cube().alignment = isLarge(goals) ? 'both' : side;
  }, message);
}
export function toggleSide(side) {
  const next = SIDE.filter((x) => sides().includes(x) !== (x === side));
  if (next.length) change(() => { cube().alignment = next.length > 1 ? 'both' : next[0]; });
  else toast('Keep at least one alignment on. Turn the other one on first.');
}
export function toggleAspect(aspect) {
  const next = MAIN.filter((x) => primaries().includes(x) !== (x === aspect));
  if (next.length) change(() => { cube().aspects = next; });
  else toast('Keep at least one aspect on. Turn another one on first.');
}
export const setRareBases = (value) => change(() => { cube().rareBases = value; });
export const setUncapLeaders = (value) => change(() => { cube().uncapLeaders = value; });
export const setTheme = (theme, word) => change(() => { cube().themes = { ...without(cube().themes, [theme]), ...(word ? { [theme]: word } : {}) }; });
export const setRemoval = (id, value) => change(() => { state.removal[id] = value; });

// ---------- this browser only ----------
export const showThemes = () => state.showThemes;
export function setShowThemes(value) { state.showThemes = value; save(); }
export const syncPoint = () => state.sync;
export function setSyncPoint(rev, base) { state.sync = { rev, base }; save(); }

/** Another tab saved: take its cubes, so that this tab does not later overwrite them with old ones. */
export function followOtherTabs() {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY || !e.newValue) return;
    let theirs;
    try { theirs = clean(JSON.parse(e.newValue)); } catch { return; } // damaged: keep what this tab has
    if (theirs.cubes.length && !same(theirs, shared())) adopt(theirs);
  });
}
