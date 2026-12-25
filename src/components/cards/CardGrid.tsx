import type { Ref } from 'react';
import type { CardListControls } from '../../hooks/useCardList.ts';
import { usePhone } from '../../hooks/usePhone.ts';
import { countOf, isOut } from '../../logic/cube.ts';
import type { Card, Cube } from '../../types.ts';
import { EmptyMessage } from './EmptyMessage.tsx';
import { Tile, type TileState } from './Tile.tsx';

interface Props {
  ref: Ref<HTMLDivElement>;
  controls: CardListControls;
}

/** One page of cards. */
export function CardGrid({ ref, controls }: Props) {
  const { list, pageCards, setFilters } = controls;
  const { cube } = list.source;
  const phone = usePhone();

  // A PC shows a leader's other side in the card's details instead.
  const showsBothSides = (card: Card) => phone && card.type === 'leader';

  return (
    <div id="grid" ref={ref} className={layoutFor(list.shown, showsBothSides)}>
      {pageCards.map((card) => (
        <Tile
          key={card.id}
          card={card}
          state={stateOf(cube, card)}
          bothSides={showsBothSides(card)}
          copies={cube.singleton ? null : countOf(cube, card.id)}
        />
      ))}
      {!list.shown.length && <EmptyMessage list={list} setFilters={setFilters} />}
    </div>
  );
}

function stateOf(cube: Cube, card: Card): TileState {
  if (cube.cards.includes(card.id)) {
    return 'in';
  }
  return isOut(cube, card.id) ? 'cut' : '';
}

/** The grid's class. Lists of only landscape cards, or of leaders with both sides, have larger tiles. */
function layoutFor(cards: Card[], showsBothSides: (card: Card) => boolean): string {
  if (!cards.length) {
    return '';
  }
  if (cards.every(showsBothSides)) {
    return 'pair';
  }
  const isLandscape = (card: Card) => card.kind !== 'main' && !showsBothSides(card);
  return cards.every(isLandscape) ? 'wide' : '';
}
