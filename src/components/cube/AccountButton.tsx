import { accountStore, type Account } from '../../state/account.ts';
import { useStore } from '../../state/create-store.ts';
import { openDialog } from '../../state/dialog.ts';

/** What the button says. There is no button without accounts, or before it is known whether someone is signed in. */
const LABELS: Record<Account['status'], string | null> = {
  off: null,
  loading: null,
  signedOut: 'Sign in',
  signedIn: 'Account',
  expired: 'Sign in again',
};

/** Opens the account window. It stands out until the person is signed in. */
export function AccountButton() {
  const { status } = useStore(accountStore);
  const label = LABELS[status];
  if (!label) {
    return null;
  }

  return (
    <div className="account">
      <button
        className={status === 'signedIn' ? undefined : 'sign-in'}
        onClick={() => openDialog({ kind: 'account' })}
      >
        {label}
      </button>
    </div>
  );
}
