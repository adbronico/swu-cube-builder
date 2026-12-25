import { useCallback, useState } from 'react';

/** Runs something that takes a while, and keeps what to tell the person if it fails. */
export function useTask() {
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const run = useCallback(async (task: () => Promise<unknown>) => {
    setIsBusy(true);
    setProblem('');
    try {
      await task();
    } catch (error) {
      setProblem(explain(error));
    }
    setIsBusy(false);
  }, []);

  return { isBusy, problem, setProblem, run };
}

/** What to tell the person when Google or Firebase reports a problem. Closing Google's window is not one. */
function explain(error: unknown): string {
  const code = String((error as { code?: unknown } | null)?.code);
  if (/popup-closed|cancelled-popup|user-cancelled/.test(code)) {
    return '';
  }
  if (code.includes('popup-blocked')) {
    return "Your browser blocked Google's window. Allow pop-ups for this site and try again.";
  }
  if (code.includes('user-mismatch')) {
    return 'That is a different Google account. Pick the one you are signed in with.';
  }
  if (code.includes('unauthorized-domain')) {
    return 'Signing in is not set up for this address.';
  }
  return 'That did not work. Check your connection and try again.';
}
