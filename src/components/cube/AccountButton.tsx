import { accountStore } from '../../state/account.ts';
import { useStore } from '../../state/create-store.ts';
import { openDialog } from '../../state/dialog.ts';

const LABELS = { off: '', loading: '', signedOut: 'Sign in', signedIn: 'Account', expired: 'Sign in again' };

/** Opens the account window, if this version of the page has accounts. It stands out until the person is signed in. */
export function AccountButton() {
  const { status } = useStore(accountStore), label = LABELS[status];
  return label && <div className="account"><button className={status === 'signedIn' ? '' : 'sign-in'} onClick={() => openDialog({ kind: 'account' })}>{label}</button></div>;
}
