import { useState } from 'react';
import { cubeToHash, fitsInLink } from '../../../logic/share.ts';
import { closeDialog, openDialog } from '../../../state/dialog.ts';
import { shareLink } from '../../../state/sharing.ts';
import type { Cube } from '../../../types.ts';
import { Checkbox } from '../../shared/Checkbox.tsx';
import { DialogActions } from '../DialogActions.tsx';

interface Props {
  cube: Cube;
  /** False where the page has no accounts, as at home. */
  canSignIn: boolean;
}

/** A link that holds the cube itself. It needs no account, but does not change along with the cube. */
export function SnapshotLink({ cube, canSignIn }: Props) {
  const [withNotes, setWithNotes] = useState(false);
  const hash = cubeToHash(cube, withNotes);
  const canShare = fitsInLink(hash);

  const share = () => {
    closeDialog();
    void shareLink(cube.name, hash);
  };

  return (
    <>
      <p>
        Whoever opens this link can look at the cube as it is now, and add a copy of it. After
        changes, share a new link.
      </p>
      {canSignIn && <p>If you sign in, you get a link that always shows your latest version.</p>}
      {cube.notes && (
        <Checkbox checked={withNotes} onChange={setWithNotes}>
          Include my notes
        </Checkbox>
      )}
      {!canShare && (
        <p className="over" role="alert">
          This is too much for a link. {withNotes ? 'Leave out the notes, or use' : 'Use'} Export to
          share a JSON backup instead.
        </p>
      )}
      <DialogActions>
        <button onClick={closeDialog}>Cancel</button>
        {canSignIn && <button onClick={() => openDialog({ kind: 'account' })}>Sign in…</button>}
        <button disabled={!canShare} onClick={share}>
          Share link
        </button>
      </DialogActions>
    </>
  );
}
