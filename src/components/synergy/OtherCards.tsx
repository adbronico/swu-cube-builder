import { useState } from 'react';
import type { SynergyGroup } from '../../logic/synergy.ts';
import { cap, plural } from '../../logic/text.ts';
import type { Card } from '../../types.ts';
import { BrowseCards } from './BrowseCards.tsx';

interface Props {
  item: SynergyGroup;
  trait: string;
  list: Card[];
  text: string;
}

/** The cards that have a trait without mentioning it. They are folded away, because a group seldom needs them. */
export function OtherCards({ item, trait, list, text }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const cards = `${plural(list.length, 'other card')} with the trait ${cap(trait)}`;

  return (
    <section className="shared-group other-cards">
      <button aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
        {isOpen ? 'Hide' : 'Show'} {cards}
      </button>
      {isOpen && <BrowseCards item={item} list={list} text={text} />}
    </section>
  );
}
