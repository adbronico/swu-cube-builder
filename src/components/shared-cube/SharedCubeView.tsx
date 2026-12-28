import { useState } from 'react';
import { packageGroups, pictureGroups, type SplitBy } from '../../logic/card-groups.ts';
import { deckOf } from '../../logic/cube.ts';
import { NO_SHARED_FILTERS, isFiltered, sharedMatcher } from '../../logic/shared-filters.ts';
import { plural } from '../../logic/text.ts';
import type { SharedCube } from '../../state/view.ts';
import { REPOSITORY } from '../shared/repository.ts';
import { SharedCardGroup } from './SharedCardGroup.tsx';
import { SharedCubeBar } from './SharedCubeBar.tsx';
import { SharedFilterBar } from './SharedFilterBar.tsx';
import { SharedNotes } from './SharedNotes.tsx';
import { SharedOverview } from './SharedOverview.tsx';

interface Props {
  shared: SharedCube;
  onAdd: () => void;
}

/** Someone's cube as pictures, to look at without adding it to your own. */
export function SharedCubeView({ shared, onAdd }: Props) {
  const { cube, missed, source } = shared;
  const [splitBy, setSplitBy] = useState<SplitBy>('cost');
  const [filters, setFilters] = useState(NO_SHARED_FILTERS);
  // Kept here, so that a group stays folded in when a filter hides it for a while.
  const [closed, setClosed] = useState<string[]>([]);
  const groups = pictureGroups(cube, splitBy, sharedMatcher(filters));
  const [packaged] = packageGroups(cube);

  const setOpen = (name: string, isOpen: boolean) =>
    setClosed((old) => [...old.filter((other) => other !== name), ...(isOpen ? [] : [name])]);

  return (
    <main className="shared">
      <SharedCubeBar shared={shared} groups={groups} onAdd={onAdd} />
      <h1>{cube.name}</h1>
      {source === 'preview' && (
        <p className="dim">This is how others see your cube when you share it.</p>
      )}
      {cube.description && <p className="description">{cube.description}</p>}
      <p className="dim">
        {plural(deckOf(cube).length, 'card')}
        {cube.singleton && ', 1 of each'}
        {packaged && `, and ${packaged.count} that come with leaders`}
        {missed > 0 && `. ${missed} more ${missed === 1 ? 'is' : 'are'} not in this card list`}
      </p>
      {cube.cards.length > 0 && <SharedOverview cube={cube} />}
      {cube.notes && <SharedNotes notes={cube.notes} />}
      <SharedFilterBar
        cube={cube}
        filters={filters}
        onFilter={setFilters}
        splitBy={splitBy}
        onSplit={setSplitBy}
      />
      {groups.map((group) => (
        <SharedCardGroup
          key={group.name}
          group={group}
          isOpen={!closed.includes(group.name)}
          onToggle={(isOpen) => setOpen(group.name, isOpen)}
        />
      ))}
      {!groups.length && (
        <p className="empty">
          {isFiltered(filters)
            ? 'No cards in this cube match these filters.'
            : 'This cube has no cards yet.'}
        </p>
      )}
      {source === 'live' && (
        <a
          className="source"
          href={`${REPOSITORY}/issues`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Report a problem with this cube
        </a>
      )}
    </main>
  );
}
