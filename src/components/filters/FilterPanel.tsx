import { cards, updated } from '../../logic/cards.ts';
import { clearFilters, type Filters } from '../../logic/filters.ts';
import { PickButtons } from './PickButtons.tsx';
import { SourceLink } from './SourceLink.tsx';
import { WordSelect } from './WordSelect.tsx';
import { PICK_GROUPS, type SetFilters } from './pick-groups.ts';

const wordsIn = (field: 'traits' | 'keywords') => [...new Set(cards.flatMap((c) => c[field]))].sort();
const TRAITS = wordsIn('traits'), KEYWORDS = wordsIn('keywords');
const [SET_GROUP, ...OTHER_GROUPS] = PICK_GROUPS;

/** The left column. */
export function FilterPanel({ filters, setFilters }: { filters: Filters; setFilters: SetFilters }) {
  const change = (next: Partial<Filters>) => setFilters((old) => ({ ...old, ...next }));
  return <aside id="filters" aria-label="Filters">
    <h1>SWU Cube Builder</h1>
    <PickButtons {...SET_GROUP} filters={filters} setFilters={setFilters} />
    <h2>Search</h2>
    <input type="search" placeholder="Name, text or trait" aria-label="Search name, text or trait" value={filters.text}
      onChange={(e) => change({ text: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); /* puts a phone's keyboard away */ }} />
    {OTHER_GROUPS.map((group) => <PickButtons key={group.group} {...group} filters={filters} setFilters={setFilters} />)}
    <WordSelect title="Trait" words={TRAITS} value={filters.trait} onChange={(trait) => change({ trait })} />
    <WordSelect title="Keyword" words={KEYWORDS} value={filters.keyword} onChange={(keyword) => change({ keyword })} />
    <button className="full" onClick={() => setFilters(clearFilters)}>Clear filters</button>
    <p className="dim">{cards.length} cards, updated {updated}.</p>
    <p className="dim small">Unofficial fan project, free to use. Not affiliated with or endorsed by Fantasy Flight Games, Asmodee, Lucasfilm or Disney. Star Wars: Unlimited, its card images and its card text belong to their owners.</p>
    <SourceLink />
  </aside>;
}
