import { MAIN } from '../../logic/cards.ts';
import type { CardList } from '../../logic/card-list.ts';
import { togglePick } from '../../logic/filters.ts';
import { cap } from '../../logic/text.ts';
import { COSTS, type SetFilters } from '../filters/pick-groups.ts';
import { Dot } from '../shared/Dot.tsx';
import { Toggle } from '../shared/Toggle.tsx';

interface Props { list: CardList; setFilters: SetFilters }

/** The aspect buttons above the cards, on the phone layout. Only the cube's own aspects are offered. */
export function QuickAspects({ list: { filters: { picks }, source: { cube } }, setFilters }: Props) {
  return <div id="quick" role="group" aria-label="Aspect">
    {MAIN.filter((a) => cube.aspects.includes(a) || picks.aspect.has(a)).map((a) => <Toggle key={a} title={cap(a)} aria-label={cap(a)}
      on={picks.aspect.has(a)} onClick={() => setFilters((old) => togglePick(old, 'aspect', a))}><Dot aspect={a} /></Toggle>)}
  </div>;
}

/** The cost buttons above the cards, on the phone layout. */
export function QuickCosts({ list: { filters: { picks } }, setFilters }: Props) {
  return <div id="quickCost" role="group" aria-label="Cost">
    {COSTS.map(({ value, label }) => <Toggle key={value} aria-label={`Cost ${label}`} on={picks.cost.has(value)}
      onClick={() => setFilters((old) => togglePick(old, 'cost', value))}>{label}</Toggle>)}
  </div>;
}
