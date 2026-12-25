// The filter buttons above the cards, on the phone layout. The PC layout has them all in the left column.
import { MAIN } from '../../logic/cards.ts';
import type { CardList } from '../../logic/card-list.ts';
import { togglePick } from '../../logic/filters.ts';
import { cap } from '../../logic/text.ts';
import { COSTS, type SetFilters } from '../filters/pick-groups.ts';
import { Dot } from '../shared/Dot.tsx';
import { Toggle } from '../shared/Toggle.tsx';

interface Props {
  list: CardList;
  setFilters: SetFilters;
}

/** Only offers the cube's own aspects, and any other that is being filtered by. */
export function QuickAspects({ list, setFilters }: Props) {
  const { cube } = list.source;
  const picked = list.filters.picks.aspect;
  const offered = MAIN.filter((aspect) => cube.aspects.includes(aspect) || picked.has(aspect));

  return (
    <div id="quick" role="group" aria-label="Aspect">
      {offered.map((aspect) => (
        <Toggle
          key={aspect}
          title={cap(aspect)}
          aria-label={cap(aspect)}
          on={picked.has(aspect)}
          onClick={() => setFilters((filters) => togglePick(filters, 'aspect', aspect))}
        >
          <Dot aspect={aspect} />
        </Toggle>
      ))}
    </div>
  );
}

export function QuickCosts({ list, setFilters }: Props) {
  const picked = list.filters.picks.cost;

  return (
    <div id="quickCost" role="group" aria-label="Cost">
      {COSTS.map(({ value, label }) => (
        <Toggle
          key={value}
          aria-label={`Cost ${label}`}
          on={picked.has(value)}
          onClick={() => setFilters((filters) => togglePick(filters, 'cost', value))}
        >
          {label}
        </Toggle>
      ))}
    </div>
  );
}
