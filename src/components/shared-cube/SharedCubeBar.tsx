import type { CardGroup } from '../../logic/card-groups.ts';
import { leaveSharedCube, type SharedCube } from '../../state/shared-cube.ts';
import { openShare, shareLink } from '../../state/sharing.ts';
import { groupId } from './SharedCardGroup.tsx';

interface Props {
  shared: SharedCube;
  groups: CardGroup[];
  onAdd: () => void;
}

/** What a visitor can do with a shared cube, and a button to jump to each group of cards. It stays in view. */
export function SharedCubeBar({ shared, groups, onAdd }: Props) {
  const isPreview = shared.source === 'preview';
  // A visitor passes on the link as it was opened, so that cards this page does not know go along.
  const share = () => (isPreview ? openShare() : shareLink(shared.cube.name, shared.hash));
  // Not links: those would replace the cube in the address.
  const jumpTo = (name: string) => document.getElementById(groupId(name))?.scrollIntoView();

  return (
    <header className="shared-bar">
      <div className="shared-actions">
        <button onClick={leaveSharedCube}>My cubes</button>
        <button onClick={share}>Share link</button>
        {!isPreview && (
          <button className="main-action" onClick={onAdd}>
            Add a copy
          </button>
        )}
      </div>
      <nav className="shared-jumps" aria-label="Jump to">
        {groups.map(({ name, count }) => (
          <button key={name} onClick={() => jumpTo(name)}>
            {name} <span>{count}</span>
          </button>
        ))}
      </nav>
    </header>
  );
}
