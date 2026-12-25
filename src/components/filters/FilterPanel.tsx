import type { KeyboardEvent } from 'react';
import { cards, updated } from '../../logic/cards.ts';
import { clearFilters, type Filters } from '../../logic/filters.ts';
import { Section } from '../shared/Section.tsx';
import { PickButtons } from './PickButtons.tsx';
import { SourceLink } from './SourceLink.tsx';
import { WordSelect } from './WordSelect.tsx';
import { PICK_GROUPS, type SetFilters } from './pick-groups.ts';

const wordsIn = (field: 'traits' | 'keywords') =>
  [...new Set(cards.flatMap((card) => card[field]))].sort();
const TRAITS = wordsIn('traits');
const KEYWORDS = wordsIn('keywords');

/** The sets come before the search box, and the other groups after it. */
const [SET_GROUP, ...OTHER_GROUPS] = PICK_GROUPS;

interface Props {
  filters: Filters;
  setFilters: SetFilters;
}

/** The left column. */
export function FilterPanel({ filters, setFilters }: Props) {
  const change = (next: Partial<Filters>) => setFilters((old) => ({ ...old, ...next }));

  return (
    <aside id="filters" aria-label="Filters">
      <h1>SWU Cube Builder</h1>
      <PickButtons {...SET_GROUP} filters={filters} setFilters={setFilters} />
      <Section title="Search">
        <input
          type="search"
          placeholder="Name, text or trait"
          aria-label="Search name, text or trait"
          value={filters.text}
          onChange={(event) => change({ text: event.target.value })}
          onKeyDown={hidePhoneKeyboard}
        />
      </Section>
      {OTHER_GROUPS.map((group) => (
        <PickButtons key={group.group} {...group} filters={filters} setFilters={setFilters} />
      ))}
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

/** Enter puts a phone's keyboard away. The list has followed every letter already, so there is nothing to submit. */
function hidePhoneKeyboard(event: KeyboardEvent<HTMLInputElement>): void {
  if (event.key === 'Enter') {
    event.currentTarget.blur();
  }
}
