import { useState } from 'react';
import { sorter } from '../../logic/cards.ts';
import { toggleCard } from '../../logic/cube.ts';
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

/** Every card in the cube. Pointing at one shows its picture, and clicking it removes it. */
export function CubeCards() {
  const { all } = useCubeCards(), [preview, setPreview] = useState<{ card: Card; top: number } | null>(null);
  if (!all.length) return <p className="dim">Click a card to add it to your cube. Click it again to rule it out, and a third time to undo that.</p>;
  return <div onMouseLeave={() => setPreview(null)}>
    {GROUPS.map(([name, test]) => ({ name, list: all.filter(test).sort(sorter('aspect')) })).filter(({ list }) => list.length).map(({ name, list }) => <div key={name}>
      <h2 className="group"><span>{name}</span><span>{list.length}</span></h2>
      {list.map((card) => <Line key={card.id} card={card} onHover={(top) => setPreview({ card, top })} onRemove={() => { setPreview(null); editCube((q) => toggleCard(q, card.id)); }} />)}
    </div>)}
    {preview && <div id="preview" style={{ top: Math.max(10, Math.min(innerHeight - PREVIEW_HEIGHT, preview.top - 150)) }}><CardImage card={preview.card} /></div>}
  </div>;
}

function Line({ card, onHover, onRemove }: { card: Card; onHover: (top: number) => void; onRemove: () => void }) {
  return <button className="line" aria-label={`Remove ${card.name}`} title={`${card.name}: click to remove`} onClick={onRemove} onMouseEnter={(e) => onHover(e.currentTarget.getBoundingClientRect().top)}>
    <span className="cost">{card.type === 'base' ? '' : card.cost}</span>
    <span className="pips">{[...new Set(card.aspects)].map((a) => <Dot key={a} aspect={a} />)}</span>
    <span className="name">{card.name}</span><span className="x">✕</span>
  </button>;
}
