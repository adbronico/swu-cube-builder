import { MAIN, SIDE } from '../../logic/cards.ts';
import type { SplitBy } from '../../logic/card-groups.ts';
import { cardsIn } from '../../logic/cube.ts';
import {
  NO_SHARED_FILTERS,
  isFiltered,
  toggled,
  type SharedFilters,
} from '../../logic/shared-filters.ts';
import { cap } from '../../logic/text.ts';
import type { Cube } from '../../types.ts';
import { COSTS } from '../filters/pick-groups.ts';
import { AspectToggle } from '../shared/AspectToggle.tsx';
import { ButtonGroup } from '../shared/ButtonGroup.tsx';
import { SearchBox } from '../shared/SearchBox.tsx';
import { Toggle } from '../shared/Toggle.tsx';

interface Props {
  cube: Cube;
  filters: SharedFilters;
  onFilter: (change: (filters: SharedFilters) => SharedFilters) => void;
  splitBy: SplitBy;
  onSplit: (splitBy: SplitBy) => void;
}

/** Finds cards in a shared cube by text, aspect and cost, and chooses how they are sorted. */
export function SharedFilterBar({ cube, filters, onFilter, splitBy, onSplit }: Props) {
  const cards = cardsIn(cube);
  const aspects = [...MAIN, ...SIDE].filter((aspect) =>
    cards.some((card) => card.aspects.includes(aspect)),
  );
  const toggleAspect = (aspect: string) =>
    onFilter((old) => ({ ...old, aspects: toggled(old.aspects, aspect) }));
  const toggleCost = (cost: string) =>
    onFilter((old) => ({ ...old, costs: toggled(old.costs, cost) }));

  return (
    <div className="shared-tools">
      <SearchBox text={filters.text} onSearch={(text) => onFilter((old) => ({ ...old, text }))} />
      <ButtonGroup label="Sort by">
        <Toggle on={splitBy === 'cost'} onClick={() => onSplit('cost')}>
          By cost
        </Toggle>
        <Toggle on={splitBy === 'aspect'} onClick={() => onSplit('aspect')}>
          By aspect
        </Toggle>
      </ButtonGroup>
      {isFiltered(filters) && (
        <button onClick={() => onFilter(() => NO_SHARED_FILTERS)}>Clear filters</button>
      )}
      <div className="shared-picks">
        <span className="dim">Aspect</span>
        <ButtonGroup label="Aspect">
          {aspects.map((aspect) => (
            <AspectToggle
              key={aspect}
              aspect={aspect}
              times={filters.aspects.has(aspect) ? 1 : 0}
              canDouble={false}
              onClick={() => toggleAspect(aspect)}
            >
              <span className="aspect-name">{cap(aspect)}</span>
            </AspectToggle>
          ))}
          <Toggle
            on={filters.aspects.has('none')}
            title="Cards without a primary aspect"
            onClick={() => toggleAspect('none')}
          >
            None
          </Toggle>
        </ButtonGroup>
      </div>
      <div className="shared-picks">
        <span className="dim">Cost</span>
        <ButtonGroup label="Cost">
          {COSTS.map(({ value, label }) => (
            <Toggle
              key={value}
              aria-label={`Cost ${label}`}
              on={filters.costs.has(value)}
              onClick={() => toggleCost(value)}
            >
              {label}
            </Toggle>
          ))}
        </ButtonGroup>
      </div>
    </div>
  );
}
