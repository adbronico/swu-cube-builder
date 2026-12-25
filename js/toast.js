// The short message in the corner.
import { $, esc } from './util.js';

const SHOW_MS = 5000;
let timer;

/** Shows a message, with an Undo button if there is a way to undo. */
export function toast(message, undo) {
  const box = $('#toast');
  box.innerHTML = `<span>${esc(message)}</span>${undo ? '<button>Undo</button>' : ''}`;
  if (undo) box.querySelector('button').onclick = undo;
  box.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { box.hidden = true; }, SHOW_MS);
}
