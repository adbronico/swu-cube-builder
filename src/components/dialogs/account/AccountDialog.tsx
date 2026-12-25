import { accountStore } from '../../../state/account.ts';
import { useStore } from '../../../state/create-store.ts';
import { SignIn } from './SignIn.tsx';
import { SignedIn } from './SignedIn.tsx';

/** Signing in, or what can be done with the account of someone who has. */
export function AccountDialog() {
  const account = useStore(accountStore);

  return (
    <div className="pages">
      {account.status === 'signedIn' ? (
        <SignedIn email={account.email} />
      ) : (
        <SignIn expiredEmail={account.status === 'expired' ? account.email : null} />
      )}
    </div>
  );
}
