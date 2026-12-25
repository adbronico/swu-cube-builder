import type { ChangeEvent } from 'react';
import type { Order } from '../../logic/cards.ts';
import type { SetFilters } from '../filters/pick-groups.ts';

const ORDER_NAMES: Record<Order, string> = {
  aspect: 'aspect',
  cost: 'cost',
  name: 'name',
  set: 'set',
  power: 'power',
  hp: 'HP',
};

interface Props {
  order: Order;
  setFilters: SetFilters;
}

/** A menu for the order of the cards. */
export function SortSelect({ order, setFilters }: Props) {
  const onChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const sort = event.target.value as Order;
    setFilters((filters) => ({ ...filters, sort }));
  };

  return (
    <select id="sort" aria-label="Sort by" value={order} onChange={onChange}>
      {Object.entries(ORDER_NAMES).map(([value, name]) => (
        <option key={value} value={value}>
          Sort by {name}
        </option>
      ))}
    </select>
  );
}
