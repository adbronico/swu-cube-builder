import type { ReactNode } from 'react';
import { code } from '../../logic/cards.ts';
import { cap } from '../../logic/text.ts';
import { useStore } from '../../state/create-store.ts';
import { synergyStore } from '../../state/synergy.ts';
import type { Card } from '../../types.ts';
import { CardImage } from '../shared/CardImage.tsx';
import { statsOf } from '../shared/image-source.ts';
import { DialogTitle } from './DialogTitle.tsx';

interface Props {
  card: Card;
  /** What can be done with the card, shown below the facts. */
  children: ReactNode;
}

/** A card's pictures, and what is printed on it. */
export function CardFacts({ card, children }: Props) {
  const groups = useStore(synergyStore).filter((item) => item.cards.includes(card.id));
  const facts = [
    cap(card.type),
    card.arena && cap(card.arena),
    card.cost !== null && `Cost ${card.cost}`,
    statsOf(card),
    card.upgrade && `+${card.upgrade[0]} / +${card.upgrade[1]} as upgrade`,
    card.unique && 'Unique',
    cap(card.rarity),
  ];
  const rules = [card.text, card.backText && `Deployed: ${card.backText}`, card.extraText];

  return (
    <div className="details">
      <div className="art">
        <CardImage card={card} />
        {card.type === 'leader' && <CardImage card={card} back />}
      </div>
      <div className="copy">
        <DialogTitle>{card.title}</DialogTitle>
        <div className="dim">{card.subtitle}</div>
        <p>
          {facts.filter(Boolean).join(' · ')}
          <br />
          <span className="dim">
            {card.aspects.map(cap).join(', ') || 'No aspect'}
            <br />
            {card.traits.map(cap).join(', ')}
          </span>
        </p>
        {rules.filter(Boolean).map((text) => (
          <p key={text} className="rules">
            {text}
          </p>
        ))}
        <p className="dim">{card.printings.map(code).join(', ')}</p>
        {groups.length > 0 && (
          <p className="dim">Part of: {groups.map((item) => item.name).join(', ')}</p>
        )}
        {children}
      </div>
    </div>
  );
}
