import { useState } from 'react';
import { signOut } from '../../../state/account.ts';
import { closeDialog } from '../../../state/dialog.ts';
import { toast } from '../../../state/toast.ts';
import { DialogActions } from '../DialogActions.tsx';
import { DialogTitle } from '../DialogTitle.tsx';
import { DeleteAccount } from './DeleteAccount.tsx';
import { WhatIsStored } from './WhatIsStored.tsx';
import { useTask } from './useTask.ts';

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
      setProblem(
        'Your latest changes could not be saved to your account. If you sign out now, they are lost.',
      );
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
      <div className="over" role="alert">
        {problem}
      </div>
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
