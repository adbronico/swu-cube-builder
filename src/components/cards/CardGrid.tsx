import type { Ref } from 'react';
import type { CardListControls } from '../../hooks/useCardList.ts';
import { usePhone } from '../../hooks/usePhone.ts';
import { countOf, isOut } from '../../logic/cube.ts';
import type { Card } from '../../types.ts';
import { EmptyMessage } from './EmptyMessage.tsx';
import { Tile } from './Tile.tsx';

/** One page of cards. */
export function CardGrid({ ref, controls }: { ref: Ref<HTMLDivElement>; controls: CardListControls }) {
  const { list, pageCards, setFilters } = controls, { shown, source: { cube } } = list, phone = usePhone();
  const showsBothSides = (c: Card) => phone && c.type === 'leader'; // PCs show the other side in the card's details
  const layout = !shown.length ? '' : shown.every(showsBothSides) ? 'pair' : shown.every((c) => c.kind !== 'main' && !showsBothSides(c)) ? 'wide' : '';
  const stateOf = ({ id }: Card) => (cube.cards.includes(id) ? 'in' : isOut(cube, id) ? 'cut' : '');
  return <div id="grid" ref={ref} className={layout}>
    {shown.length ? pageCards.map((c) => <Tile key={c.id} card={c} state={stateOf(c)} bothSides={showsBothSides(c)} copies={cube.singleton ? null : countOf(cube, c.id)} />) : <EmptyMessage list={list} setFilters={setFilters} />}
  </div>;
}
