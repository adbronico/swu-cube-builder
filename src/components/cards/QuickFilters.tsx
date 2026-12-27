// The filter buttons above the cards, on the phone layout. The PC layout has them all in the left column.
import type { MainAspect } from '../../types.ts';
import { MAIN, SIDE } from '../../logic/cards.ts';
import type { CardList } from '../../logic/card-list.ts';
import { canDouble, cycleAspect, timesPicked, togglePick } from '../../logic/filters.ts';
import { COSTS, type SetFilters } from '../filters/pick-groups.ts';
import { AspectToggle } from '../shared/AspectToggle.tsx';
import { Toggle } from '../shared/Toggle.tsx';

interface Props {
  list: CardList;
  setFilters: SetFilters;
}

/** Offers both alignments, the cube's own aspects, and any other aspect that is being filtered by. */
export function QuickAspects({ list, setFilters }: Props) {
  const { filters, source } = list;
  const { cube } = source;
  const isOffered = (aspect: MainAspect) =>
    cube.aspects.includes(aspect) || filters.picks.aspect.has(aspect);

  return (
    <div id="quick" role="group" aria-label="Aspect">
      {[...MAIN.filter(isOffered), ...SIDE].map((aspect) => (
        <AspectToggle
          key={aspect}
          aspect={aspect}
          times={timesPicked(filters, aspect)}
          canDouble={canDouble(filters, aspect, source)}
          onClick={() => setFilters((old) => cycleAspect(old, aspect, source))}
        />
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
