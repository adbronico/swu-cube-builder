import { useState } from 'react';
import { signOut } from '../../../state/account.ts';
import { cloudStore } from '../../../state/cloud.ts';
import { closeDialog } from '../../../state/dialog.ts';
import { toast } from '../../../state/toast.ts';
import { Problem } from '../../shared/Problem.tsx';
import { DialogActions } from '../DialogActions.tsx';
import { DialogTitle } from '../DialogTitle.tsx';
import { DeleteAccount } from './DeleteAccount.tsx';
import { WhatIsStored } from './WhatIsStored.tsx';
import { useTask } from '../../../hooks/useTask.ts';

const UNSAVED =
  'Your latest changes could not be saved to your account. If you sign out now, they are lost.';
const LINKS_BEHIND =
  'Your cubes are saved, but your share links could not be updated. If you sign out now, others may still see an older version, or a cube you deleted, until you sign in again.';

/** Who is signed in, with buttons to sign out and to delete the account. */
export function SignedIn({ email }: { email: string }) {
  const { isBusy, problem, setProblem, run } = useTask();
  const [isDeleting, setIsDeleting] = useState(false);
  /** Set once signing out has failed to save. Signing out again then goes ahead without saving. */
  const [saveFailed, setSaveFailed] = useState(false);

  const leave = () =>
    run(async () => {
      if (await signOut(saveFailed)) {
        closeDialog();
        toast('Signed out');
        return;
      }
      setSaveFailed(true);
      setProblem(cloudStore.get() === 'linksBehind' ? LINKS_BEHIND : UNSAVED);
    });

  if (isDeleting) {
    return <DeleteAccount onCancel={() => setIsDeleting(false)} />;
  }
  return (
    <>
      <DialogTitle>Your account</DialogTitle>
      <p>
        Signed in as <b>{email}</b>. Signing out saves your changes to your account, then takes your
        cubes out of this browser.
      </p>
      <WhatIsStored />
      <Problem text={problem} />
      <DialogActions>
        <button onClick={closeDialog}>Close</button>
        <button disabled={isBusy} onClick={() => setIsDeleting(true)}>
          Delete account…
        </button>
        <button disabled={isBusy} onClick={leave}>
          {saveFailed ? 'Sign out anyway' : 'Sign out'}
        </button>
      </DialogActions>
    </>
  );
}
