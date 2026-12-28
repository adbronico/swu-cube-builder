import type { Ref } from 'react';
import type { CardListControls } from '../../hooks/useCardList.ts';
import { asInCube, countOf, isOut } from '../../logic/cube.ts';
import { packagedIds } from '../../logic/packages.ts';
import { layoutOf } from '../../logic/pages.ts';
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
  const isReviewing = list.filters.picks.show.has('cut');
  const gridClass = [layoutOf(list.shown), isReviewing && 'reviewing'].filter(Boolean).join(' ');
  const packaged = packagedIds(cube);

  return (
    <div id="grid" ref={ref} className={gridClass}>
      {pageCards.map((card) => (
        <Tile
          key={card.id}
          card={cube.cards.includes(card.id) ? asInCube(cube, card) : card}
          isPackaged={packaged.has(card.id)}
          canPick={!(cube.singleton && packaged.has(card.id))}
          state={stateOf(cube, card)}
          bothSides={card.type === 'leader'}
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
