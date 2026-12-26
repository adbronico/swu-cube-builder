import { useState } from 'react';
import { MAIN, SIDE } from '../../logic/cards.ts';
import { NO_FILTERS, aspectsMatch, togglePick } from '../../logic/filters.ts';
import type { SynergyGroup } from '../../logic/synergy.ts';
import { cap, plural } from '../../logic/text.ts';
import type { Card } from '../../types.ts';
import { ButtonGroup } from '../shared/ButtonGroup.tsx';
import { Dot } from '../shared/Dot.tsx';
import { Toggle } from '../shared/Toggle.tsx';
import { AddAll } from './AddAll.tsx';
import { CardPages } from './CardPages.tsx';

interface Props {
  item: SynergyGroup;
  list: Card[];
  /** The words that were searched for. */
  text: string;
  canAddAll?: boolean;
}

/** A long list of cards, in pages, with buttons to narrow it down by aspect. */
export function BrowseCards({ item, list, text, canAddAll = false }: Props) {
  const [filters, setFilters] = useState(NO_FILTERS);
  const found = list.filter((card) => aspectsMatch(card, filters));
  const picked = filters.picks.aspect;
  const toggle = (aspect: string) => setFilters((old) => togglePick(old, 'aspect', aspect));

  return (
    <div className="browse-cards">
      <ButtonGroup label="Aspect">
        {/* On or off. Asking for an aspect twice, as in the builder, is not worth it here. */}
        {[...MAIN, ...SIDE].map((aspect) => (
          <Toggle
            key={aspect}
            className="aspect"
            on={picked.has(aspect)}
            onClick={() => toggle(aspect)}
          >
            <Dot aspect={aspect} />
            {cap(aspect)}
          </Toggle>
        ))}
        <Toggle on={picked.has('none')} onClick={() => toggle('none')}>
          No aspect
        </Toggle>
      </ButtonGroup>
      <p className="dim" role="status">
        {plural(found.length, 'card')}
      </p>
      {canAddAll && <AddAll item={item} list={found} />}
      {/* A new search starts at the first page. */}
      <CardPages key={[text, ...picked].join()} item={item} list={found} />
    </div>
  );
}
