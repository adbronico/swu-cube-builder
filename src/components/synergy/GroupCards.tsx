import { cardsOf } from '../../logic/cards.ts';
import type { SynergyGroup } from '../../logic/synergy.ts';
import { GroupGrid } from './GroupGrid.tsx';

/** The cards in a group. */
export function GroupCards({ item }: { item: SynergyGroup }) {
  return (
    <>
      <p className="dim">Press a card to take it out.</p>
      <GroupGrid item={item} list={cardsOf(item.cards)} />
    </>
  );
}
