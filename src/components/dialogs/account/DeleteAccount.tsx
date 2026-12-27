import { deleteAccount } from '../../../state/account.ts';
import { closeDialog } from '../../../state/dialog.ts';
import { toast } from '../../../state/toast.ts';
import { Problem } from '../../shared/Problem.tsx';
import { DialogActions } from '../DialogActions.tsx';
import { DialogTitle } from '../DialogTitle.tsx';
import { useTask } from '../../../hooks/useTask.ts';

/** Asks whether to delete the account, because that cannot be undone. */
export function DeleteAccount({ onCancel }: { onCancel: () => void }) {
  const { isBusy, problem, run } = useTask();

  const remove = () =>
    run(async () => {
      await deleteAccount();
      closeDialog();
      toast('Your account is deleted. Your cubes are still in this browser.');
    });

  return (
    <>
      <DialogTitle>Delete your account?</DialogTitle>
      <p>
        This deletes your account and every cube saved in it. It cannot be undone. The cubes stay in
        this browser. Google will ask you to confirm that it is you.
      </p>
      <Problem text={problem} />
      <DialogActions>
        <button disabled={isBusy} onClick={onCancel}>
          Cancel
        </button>
        <button disabled={isBusy} onClick={remove}>
          Delete account
        </button>
      </DialogActions>
    </>
  );
}
