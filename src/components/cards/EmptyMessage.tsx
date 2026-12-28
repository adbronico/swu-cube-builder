import type { CardList } from '../../logic/card-list.ts';
import { limitNames, togglePick } from '../../logic/filters.ts';
import { listOf } from '../../logic/text.ts';
import type { SetFilters } from '../filters/pick-groups.ts';

/** What an empty list shows: why it is empty, and how to see the cards that were held back. */
export function EmptyMessage({ list, setFilters }: { list: CardList; setFilters: SetFilters }) {
  const { outside, putAway, inCube, withLeaders, limits } = list;
  return (
    <div className="empty">
      <p>No cards of this type match these filters.</p>
      {outside > 0 && (
        <p>
          {outside} more {outside === 1 ? 'is' : 'are'} hidden because this cube only uses{' '}
          {listOf(limitNames(limits))}.<br />
          <button onClick={() => setFilters((old) => togglePick(old, 'outside', 'any'))}>
            Show them
          </button>
        </p>
      )}
      {inCube > 0 && (
        <p>
          {inCube} already in the cube.
          <br />
          <button onClick={() => setFilters((old) => togglePick(old, 'show', 'in'))}>
            Show cards in the cube
          </button>
        </p>
      )}
      {withLeaders > 0 && (
        <p>
          {withLeaders} {withLeaders === 1 ? 'comes' : 'come'} with a leader.
          <br />
          <button onClick={() => setFilters((old) => togglePick(old, 'show', 'packaged'))}>
            Show cards with leaders
          </button>
        </p>
      )}
      {putAway > 0 && (
        <p>
          {putAway} ruled out.
          <br />
          <button onClick={() => setFilters((old) => togglePick(old, 'show', 'cut'))}>
            Show ruled out
          </button>
        </p>
      )}
    </div>
  );
}
