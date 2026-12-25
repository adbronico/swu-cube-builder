// Card pictures. They are links to the publisher's own copies; nothing is stored here.
import { byId } from './cards.js';
import { cap, dot, esc } from './util.js';

// Set this to false to use text cards everywhere. A card also becomes one by itself if its picture does not load.
const SHOW_IMAGES = true;

/** The address of a card's front, or of a leader's deployed side. Every picture address on the page comes from here. */
export const imageOf = (card, back = false) => (SHOW_IMAGES && (back ? card.printing.back : card.printing.img)) || '';

export function statsOf(card) {
  if (card.power === null) return card.hp === null ? '' : `${card.hp} HP`;
  const plus = card.type === 'upgrade' ? '+' : '';
  return `${plus}${card.power} / ${plus}${card.hp}`;
}

/** A card drawn as text. */
function textCard(card, back) {
  const isUnit = card.type !== 'leader' || back;
  const type = [cap(card.type) + (back ? ' (deployed)' : ''), isUnit && card.arena && cap(card.arena), ...card.traits.map(cap)];
  const rules = back ? card.backText || card.text : [card.text, card.extraText].filter(Boolean).join('\n');
  return `<span class="text-card" style="border-top-color: var(--${card.aspects[0] ?? 'line'})">
    <span class="text-top">${card.cost === null ? '' : `<b class="text-cost">${card.cost}</b>`}${card.aspects.map(dot).join('')}</span>
    <b class="text-name">${esc(card.title)}</b>
    ${card.subtitle ? `<span class="dim">${esc(card.subtitle)}</span>` : ''}
    <span class="dim">${esc(type.filter(Boolean).join(' · '))}</span>
    <span class="text-rules">${esc(rules)}</span>
    ${isUnit ? `<b class="text-stats">${statsOf(card)}</b>` : ''}
  </span>`;
}

/** A card's picture, or its text card if it has none. */
export function cardImage(card, back = false) {
  const src = imageOf(card, back);
  if (!src) return textCard(card, back);
  const img = `<img src="${esc(src)}" alt="${esc(card.name)}" data-image="${esc(card.id)}"${back ? ' data-back' : ''}>`;
  // Leader fronts and bases are landscape. So is the other side of the one leader that never becomes a unit.
  const landscape = back ? !card.arena : card.kind === 'leader' || card.type === 'base';
  return landscape ? `<span class="landscape${back ? ' back' : ''}">${img}</span>` : img;
}

/** Handles pictures as they load or fail, wherever they are on the page. */
export function watchImages() {
  document.addEventListener('error', ({ target: el }) => {
    if (el.tagName !== 'IMG' || !el.dataset.image || !el.getAttribute('src')) return;
    (el.closest('.landscape') ?? el).outerHTML = textCard(byId.get(el.dataset.image), 'back' in el.dataset);
  }, true);
  document.addEventListener('load', ({ target: el }) => {
    if (el.tagName !== 'IMG' || !el.closest('.landscape')) return;
    el.classList.toggle('turned', el.naturalHeight > el.naturalWidth); // the publisher stores most of these on their side
    el.classList.add('ready');
  }, true);
}
