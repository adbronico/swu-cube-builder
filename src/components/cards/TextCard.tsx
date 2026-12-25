import { cap } from '../../logic/text.ts';
import type { Card } from '../../types.ts';
import { Dot } from '../shared/Dot.tsx';
import { statsOf } from './image-source.ts';

/** A card drawn as text, for when there is no picture. */
export function TextCard({ card, back }: { card: Card; back: boolean }) {
  const isUnit = card.type !== 'leader' || back;
  const type = [
    cap(card.type) + (back ? ' (deployed)' : ''),
    isUnit && card.arena && cap(card.arena),
    ...card.traits.map(cap),
  ];
  const rules = back
    ? card.backText || card.text
    : [card.text, card.extraText].filter(Boolean).join('\n');
  return (
    <span className="text-card" style={{ borderTopColor: `var(--${card.aspects[0] ?? 'line'})` }}>
      <span className="text-top">
        {card.cost !== null && <b className="text-cost">{card.cost}</b>}
        {card.aspects.map((aspect, index) => (
          <Dot key={index} aspect={aspect} />
        ))}
      </span>
      <b className="text-name">{card.title}</b>
      {card.subtitle && <span className="dim">{card.subtitle}</span>}
      <span className="dim">{type.filter(Boolean).join(' · ')}</span>
      <span className="text-rules">{rules}</span>
      {isUnit && <b className="text-stats">{statsOf(card)}</b>}
    </span>
  );
}
