import { useRef, useState } from 'react';
import { sorter } from '../../logic/cards.ts';
import type { SynergyGroup } from '../../logic/synergy.ts';
import type { Card } from '../../types.ts';
import { GroupGrid } from './GroupGrid.tsx';

const PAGE_SIZE = 24;

/** Cards to put in a group or take out, one page at a time. Leaders and bases come first, as in the grid. */
export function CardPages({ item, list }: { item: SynergyGroup; list: Card[] }) {
  const [turnedTo, setTurnedTo] = useState(0);
  const top = useRef<HTMLDivElement>(null);
  const lastPage = Math.max(0, Math.ceil(list.length / PAGE_SIZE) - 1);
  const page = Math.min(turnedTo, lastPage); // the list gets shorter when cards in the group are hidden
  const isMain = (card: Card) => Number(card.kind === 'main');
  const sorted = list.toSorted((a, b) => isMain(a) - isMain(b) || sorter('cost')(a, b));

  const turnTo = (next: number) => {
    setTurnedTo(next);
    top.current?.scrollIntoView(); // the buttons are at the end of the page
  };

  return (
    <div ref={top} className="card-pages">
      <GroupGrid item={item} list={sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)} />
      {lastPage > 0 && (
        <nav aria-label="Pages">
          <button disabled={page === 0} onClick={() => turnTo(page - 1)}>
            Previous
          </button>
          <span>
            Page {page + 1} of {lastPage + 1}
          </span>
          <button disabled={page === lastPage} onClick={() => turnTo(page + 1)}>
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
