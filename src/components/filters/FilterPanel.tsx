import type { Cube } from '../../types.ts';
import { KEYWORDS, TRAITS, cards, updated } from '../../logic/cards.ts';
import { clearFilters, type Filters } from '../../logic/filters.ts';
import { SynergyFilter } from './SynergyFilter.tsx';
import { PickButtons } from './PickButtons.tsx';
import { SourceLink } from './SourceLink.tsx';
import { WordSelect } from './WordSelect.tsx';
import { PICK_GROUPS, type SetFilters } from './pick-groups.ts';

interface Props {
  filters: Filters;
  cube: Cube;
  setFilters: SetFilters;
}

/** The left column. */
export function FilterPanel({ filters, cube, setFilters }: Props) {
  const change = (next: Partial<Filters>) => setFilters((old) => ({ ...old, ...next }));

  return (
    <aside id="filters" aria-label="Filters">
      <h1>SWU Cube Builder</h1>
      {PICK_GROUPS.map((group) => (
        <PickButtons
          key={group.group}
          {...group}
          filters={filters}
          cube={cube}
          setFilters={setFilters}
        />
      ))}
      <SynergyFilter filters={filters} setFilters={setFilters} />
      <WordSelect
        title="Trait"
        words={TRAITS}
        value={filters.trait}
        onChange={(trait) => change({ trait })}
      />
      <WordSelect
        title="Keyword"
        words={KEYWORDS}
        value={filters.keyword}
        onChange={(keyword) => change({ keyword })}
      />
      <button className="full" onClick={() => setFilters(clearFilters)}>
        Clear filters
      </button>
      <footer>
        <p className="dim">
          {cards.length} cards, updated {updated}.
        </p>
        <p className="dim small">
          Unofficial fan project, free to use. Not affiliated with or endorsed by Fantasy Flight
          Games, Asmodee, Lucasfilm or Disney. Star Wars: Unlimited, its card images and its card
          text belong to their owners.
        </p>
        <SourceLink />
      </footer>
    </aside>
  );
}
