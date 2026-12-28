import { useState } from 'react';
import { packageGroups, pictureGroups, type SplitBy } from '../../logic/card-groups.ts';
import { deckOf } from '../../logic/cube.ts';
import { finder } from '../../logic/filters.ts';
import { plural } from '../../logic/text.ts';
import type { SharedCube } from '../../state/view.ts';
import { REPOSITORY } from '../shared/repository.ts';
import { ButtonGroup } from '../shared/ButtonGroup.tsx';
import { SearchBox } from '../shared/SearchBox.tsx';
import { Toggle } from '../shared/Toggle.tsx';
import { SharedCardGroup } from './SharedCardGroup.tsx';
import { SharedCubeBar } from './SharedCubeBar.tsx';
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
  const [text, setText] = useState('');
  const isShown = finder(text);
  const groups = pictureGroups(cube, splitBy, isShown);
  const [packaged] = packageGroups(cube);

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
      <div className="shared-tools">
        <SearchBox text={text} onSearch={setText} />
        <ButtonGroup label="Sort by">
          <Toggle on={splitBy === 'cost'} onClick={() => setSplitBy('cost')}>
            By cost
          </Toggle>
          <Toggle on={splitBy === 'aspect'} onClick={() => setSplitBy('aspect')}>
            By aspect
          </Toggle>
        </ButtonGroup>
      </div>
      {groups.map((group) => (
        <SharedCardGroup key={group.name} group={group} />
      ))}
      {!groups.length && (
        <p className="empty">
          {text ? 'No cards in this cube match your search.' : 'This cube has no cards yet.'}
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
