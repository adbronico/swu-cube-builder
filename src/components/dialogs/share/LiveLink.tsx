import { useEffect, useState } from 'react';
import { saveToCloud } from '../../../state/cloud.ts';
import { closeDialog } from '../../../state/dialog.ts';
import {
  liveHashOf,
  readLiveLink,
  shareLive,
  shareNotes,
  stopSharing,
} from '../../../state/live-links.ts';
import { saveStatus } from '../../../state/save-status.ts';
import { shareLink } from '../../../state/sharing.ts';
import { toast } from '../../../state/toast.ts';
import type { Cube } from '../../../types.ts';
import { Checkbox } from '../../shared/Checkbox.tsx';
import { DialogActions } from '../DialogActions.tsx';
import { useTask } from '../account/useTask.ts';

/** A link that shows the cube as it was last saved to the account, until its owner stops sharing it. */
export function LiveLink({ cube }: { cube: Cube }) {
  const { id, name, notes } = cube;
  /** Null until the account has told. */
  const [isShared, setIsShared] = useState<boolean | null>(null);
  const [withNotes, setWithNotes] = useState(false);
  const { isBusy, problem, setProblem, run } = useTask();

  // The account knows whether the cube is shared, because another device may have done that.
  useEffect(() => {
    void run(async () => {
      const link = await readLiveLink(id);
      setIsShared(link !== null);
      setWithNotes(link?.withNotes ?? false);
    });
  }, [run, id]);

  const start = () =>
    run(async () => {
      if (!(await saveToCloud())) {
        setProblem(saveStatus.get());
        return;
      }
      await shareLive(id, withNotes);
      setIsShared(true);
    });
  const includeNotes = (include: boolean) =>
    run(async () => {
      if (isShared) {
        setIsShared(await shareNotes(id, include)); // another device may have stopped sharing it
      }
      setWithNotes(include);
    });
  // Closed first, because the message that the link was copied would be behind the window.
  const share = () => {
    closeDialog();
    void shareLink(name, liveHashOf(id));
  };
  const stop = () =>
    run(async () => {
      await stopSharing(id);
      closeDialog();
      toast(`${name} is not shared anymore`);
    });

  return (
    <>
      {isShared ? (
        <p>
          This cube is shared. Whoever has the link sees the version you last saved to your account,
          and can add a copy of it. Press Save after changes to update it.
        </p>
      ) : (
        <p>
          Whoever has the link can look at this cube, and add a copy of it. It always shows the
          version you last saved to your account, and you can stop sharing it at any time.
        </p>
      )}
      {(notes || withNotes) && (
        <Checkbox
          checked={withNotes}
          disabled={isBusy || isShared === null}
          onChange={includeNotes}
        >
          Include my notes
        </Checkbox>
      )}
      <div className="over" role="alert">
        {problem}
      </div>
      <DialogActions>
        <button onClick={closeDialog}>Close</button>
        {isShared ? (
          <>
            <button disabled={isBusy} onClick={stop}>
              Stop sharing
            </button>
            <button onClick={share}>Share link</button>
          </>
        ) : (
          <button disabled={isBusy || isShared === null} onClick={start}>
            Save and share
          </button>
        )}
      </DialogActions>
    </>
  );
}
