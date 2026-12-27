import { useEffect, useState } from 'react';
import { keepWithoutAccount, loadFirebase, signIn } from '../../../state/account.ts';
import { closeDialog } from '../../../state/dialog.ts';
import { Problem } from '../../shared/Problem.tsx';
import { DialogActions } from '../DialogActions.tsx';
import { DialogTitle } from '../DialogTitle.tsx';
import { WhatIsStored } from './WhatIsStored.tsx';
import { useTask } from '../../../hooks/useTask.ts';

interface Props {
  /** The account that the cubes in this browser belong to, if Google ended its sign-in. */
  expiredEmail: string | null;
}

export function SignIn({ expiredEmail }: Props) {
  const [isReady, setIsReady] = useState(false);
  const { isBusy, problem, run } = useTask();

  // Loaded before the click, because browsers only allow a pop-up right after one.
  useEffect(() => {
    void run(async () => {
      await loadFirebase();
      setIsReady(true);
    });
  }, [run]);

  const continueWithGoogle = () =>
    run(async () => {
      await signIn();
      closeDialog();
    });
  const keepCubes = () => {
    keepWithoutAccount();
    closeDialog();
  };

  return (
    <>
      <DialogTitle>{expiredEmail ? 'Sign in again' : 'Sign in'}</DialogTitle>
      {expiredEmail ? (
        <p>
          The cubes in this browser belong to <b>{expiredEmail}</b>. Sign in with that account to
          keep saving them there.
        </p>
      ) : (
        <p>
          Your cubes will be saved to your account, and you can use them on any device where you
          sign in. The cubes in this browser are added to it now. After that, press Save when you
          want to keep your changes there.
        </p>
      )}
      <WhatIsStored />
      <Problem text={problem} />
      <DialogActions>
        <button onClick={closeDialog}>Not now</button>
        {expiredEmail && <button onClick={keepCubes}>Keep these cubes without an account</button>}
        <button disabled={isBusy || !isReady} onClick={continueWithGoogle}>
          Continue with Google
        </button>
      </DialogActions>
    </>
  );
}
