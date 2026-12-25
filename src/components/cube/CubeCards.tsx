import { useState } from 'react';
import { cardsOf, sorter } from '../../logic/cards.ts';
import { countOf, withCount } from '../../logic/cube.ts';
import { editCube } from '../../state/store.ts';
import type { Card } from '../../types.ts';
import { CardImage } from '../cards/CardImage.tsx';
import { Dot } from '../shared/Dot.tsx';
import { useCubeCards } from './useCubeCards.ts';

const PREVIEW_HEIGHT = 410;
const GROUPS: [string, (card: Card) => boolean][] = [
  ['Leaders', (c) => c.type === 'leader'],
  ['Common bases', (c) => c.kind === 'base'],
  ['Rare bases', (c) => c.kind === 'rareBase'],
  ['Units', (c) => c.type === 'unit'],
  ['Events', (c) => c.type === 'event'],
  ['Upgrades', (c) => c.type === 'upgrade'],
];

/** Every card in the cube. Pointing at one shows its picture, and clicking it removes it, one copy at a time. */
export function CubeCards() {
  const { cube } = useCubeCards(), [preview, setPreview] = useState<{ card: Card; top: number } | null>(null), all = cardsOf(cube.cards);
  const total = (list: Card[]) => list.reduce((sum, c) => sum + countOf(cube, c.id), 0);
  const removeOne = ({ id }: Card) => { setPreview(null); editCube((q) => withCount(q, id, countOf(q, id) - 1)); };
  if (!all.length) return <p className="dim">Click a card to add it to your cube. Click it again to rule it out, and a third time to undo that.</p>;
  return <div onMouseLeave={() => setPreview(null)}>
    {GROUPS.map(([name, test]) => ({ name, list: all.filter(test).sort(sorter('aspect')) })).filter(({ list }) => list.length).map(({ name, list }) => <div key={name}>
      <h2 className="group"><span>{name}</span><span>{total(list)}</span></h2>
      {list.map((card) => <Line key={card.id} card={card} count={countOf(cube, card.id)} onHover={(top) => setPreview({ card, top })} onRemove={() => removeOne(card)} />)}
    </div>)}
    {preview && <div id="preview" style={{ top: Math.max(10, Math.min(innerHeight - PREVIEW_HEIGHT, preview.top - 150)) }}><CardImage card={preview.card} /></div>}
  </div>;
}

function Line({ card, count, onHover, onRemove }: { card: Card; count: number; onHover: (top: number) => void; onRemove: () => void }) {
  return <button className="line" aria-label={`Remove ${count > 1 ? 'one ' : ''}${card.name}`} title={`${card.name}: click to remove${count > 1 ? ' one' : ''}`} onClick={onRemove} onMouseEnter={(e) => onHover(e.currentTarget.getBoundingClientRect().top)}>
    <span className="cost">{card.type === 'base' ? '' : card.cost}</span>
    <span className="pips">{[...new Set(card.aspects)].map((a) => <Dot key={a} aspect={a} />)}</span>
    <span className="name">{card.name}</span>{count > 1 && <span className="count">×{count}</span>}<span className="x">✕</span>
  </button>;
}
