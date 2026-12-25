import { useEffect, useState } from 'react';
import { accountStore, deleteAccount, keepWithoutAccount, loadFirebase, signIn, signOut } from '../../state/account.ts';
import { useStore } from '../../state/create-store.ts';
import { closeDialog } from '../../state/dialog.ts';
import { toast } from '../../state/toast.ts';

/** What to tell the person when Google or Firebase reports a problem. Closing Google's window is not one. */
function explain(error: unknown): string {
  const code = String((error as { code?: unknown } | null)?.code);
  if (/popup-closed|cancelled-popup|user-cancelled/.test(code)) return '';
  if (code.includes('popup-blocked')) return "Your browser blocked Google's window. Allow pop-ups for this site and try again.";
  if (code.includes('user-mismatch')) return 'That is a different Google account. Pick the one you are signed in with.';
  if (code.includes('unauthorized-domain')) return 'Signing in is not set up for this address.';
  return 'That did not work. Check your connection and try again.';
}

/** Runs one thing at a time, and shows what went wrong. */
function useTask() {
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState('');
  const run = async (task: () => Promise<unknown>) => {
    setBusy(true);
    setProblem('');
    try { await task(); } catch (error) { setProblem(explain(error)); }
    setBusy(false);
  };
  return { busy, problem, setProblem, run };
}

export function AccountDialog() {
  const account = useStore(accountStore);
  return <div className="pages">{account.status === 'signedIn' ? <SignedIn email={account.email} /> : <SignIn expired={account.status === 'expired' ? account.email : null} />}</div>;
}

function SignIn({ expired }: { expired: string | null }) {
  const [ready, setReady] = useState(false), { busy, problem, run } = useTask();
  // Loaded before the click, because browsers only allow a pop-up right after one.
  useEffect(() => { run(async () => { await loadFirebase(); setReady(true); }); }, []);
  return <>
    <h3>{expired ? 'Sign in again' : 'Sign in'}</h3>
    {expired
      ? <p>The cubes in this browser belong to <b>{expired}</b>. Sign in with that account to keep saving them there.</p>
      : <p>Your cubes will be saved to your account, and you can use them on any device where you sign in. The cubes in this browser are added to it now. After that, press Save when you want to keep your changes there.</p>}
    <WhatIsStored />
    <div className="over" role="alert">{problem}</div>
    <div className="end">
      <button onClick={closeDialog}>Not now</button>
      {expired && <button onClick={() => { keepWithoutAccount(); closeDialog(); }}>Keep these cubes without an account</button>}
      <button disabled={busy || !ready} onClick={() => run(async () => { await signIn(); closeDialog(); })}>Continue with Google</button>
    </div>
  </>;
}

function SignedIn({ email }: { email: string }) {
  const { busy, problem, setProblem, run } = useTask(), [unsaved, setUnsaved] = useState(false), [deleting, setDeleting] = useState(false);
  const leave = () => run(async () => {
    if (await signOut(unsaved)) { closeDialog(); toast('Signed out'); return; }
    setUnsaved(true);
    setProblem('Your latest changes could not be saved to your account. If you sign out now, they are lost.');
  });
  const remove = () => run(async () => { await deleteAccount(); closeDialog(); toast('Your account is deleted. Your cubes are still in this browser.'); });

  if (deleting) return <>
    <h3>Delete your account?</h3>
    <p>This deletes your account and every cube saved in it. It cannot be undone. The cubes stay in this browser. Google will ask you to confirm that it is you.</p>
    <div className="over" role="alert">{problem}</div>
    <div className="end">
      <button disabled={busy} onClick={() => setDeleting(false)}>Cancel</button>
      <button disabled={busy} onClick={remove}>Delete account</button>
    </div>
  </>;
  return <>
    <h3>Your account</h3>
    <p>Signed in as <b>{email}</b>. Signing out saves your changes to your account, then takes your cubes out of this browser.</p>
    <WhatIsStored />
    <div className="over" role="alert">{problem}</div>
    <div className="end">
      <button onClick={closeDialog}>Close</button>
      <button disabled={busy} onClick={() => setDeleting(true)}>Delete account…</button>
      <button disabled={busy} onClick={leave}>{unsaved ? 'Sign out anyway' : 'Sign out'}</button>
    </div>
  </>;
}

function WhatIsStored() {
  return <p className="dim small">
    Stored with Google Firebase: your Google account's name, email address and picture link, which are only used to sign you in, and your cubes.
    Other visitors cannot see any of it. You can delete it all here at any time.
  </p>;
}
