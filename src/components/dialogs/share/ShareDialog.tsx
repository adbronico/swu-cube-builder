import { accountStore } from '../../../state/account.ts';
import { useStore } from '../../../state/create-store.ts';
import { useCubes } from '../../../state/store.ts';
import { DialogTitle } from '../DialogTitle.tsx';
import { LiveLink } from './LiveLink.tsx';
import { SnapshotLink } from './SnapshotLink.tsx';

/** Sharing a cube: with a link that follows its changes for those who are signed in, or else with a snapshot. */
export function ShareDialog({ id }: { id: string }) {
  const { status } = useStore(accountStore);
  const cube = useCubes().cubes.find((other) => other.id === id);

  if (!cube) {
    return <DialogTitle>This cube was deleted on another device</DialogTitle>;
  }
  return (
    <div className="pages">
      <DialogTitle>Share {cube.name}</DialogTitle>
      {status === 'signedIn' ? (
        <LiveLink cube={cube} />
      ) : (
        <SnapshotLink cube={cube} canSignIn={status !== 'off'} />
      )}
    </div>
  );
}
