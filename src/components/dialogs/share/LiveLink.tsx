import { useEffect, useState } from 'react';
import { saveToCloud } from '../../../state/cloud.ts';
import { closeDialog } from '../../../state/dialog.ts';
import { readLiveLink, shareLive, shareNotes, stopSharing } from '../../../state/live-links.ts';
import { saveStatus } from '../../../state/save-status.ts';
import { shareLink } from '../../../state/sharing.ts';
import { toast } from '../../../state/toast.ts';
import type { Cube } from '../../../types.ts';
import { Checkbox } from '../../shared/Checkbox.tsx';
import { Problem } from '../../shared/Problem.tsx';
import { DialogActions } from '../DialogActions.tsx';
import { useTask } from '../../../hooks/useTask.ts';

/** A link that shows the cube as it was last saved to the account, until its owner stops sharing it. */
export function LiveLink({ cube }: { cube: Cube }) {
  const { id, name, notes } = cube;
  /** The part of the address that leads to the cube. Null if it is not shared, and undefined until the account has told. */
  const [hash, setHash] = useState<string | null>();
  const [withNotes, setWithNotes] = useState(false);
  const { isBusy, problem, setProblem, run } = useTask();
  const isKnown = hash !== undefined;

  // The account knows whether the cube is shared, because another device may have done that.
  useEffect(() => {
    void run(async () => {
      const link = await readLiveLink(id);
      setHash(link?.hash ?? null);
      setWithNotes(link?.withNotes ?? false);
    });
  }, [run, id]);

  const start = () =>
    run(async () => {
      if (!(await saveToCloud())) {
        setProblem(saveStatus.get());
        return;
      }
      setHash(await shareLive(id, withNotes));
    });
  const includeNotes = (include: boolean) =>
    run(async () => {
      if (hash && !(await shareNotes(id, include))) {
        setHash(null); // another device stopped sharing it
      }
      setWithNotes(include);
    });
  // Closed first, because the message that the link was copied would be behind the window.
  const share = (link: string) => {
    closeDialog();
    void shareLink(name, link);
  };
  const stop = () =>
    run(async () => {
      await stopSharing(id);
      closeDialog();
      toast(`${name} is not shared anymore`);
    });

  return (
    <>
      {hash ? (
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
        <Checkbox checked={withNotes} disabled={isBusy || !isKnown} onChange={includeNotes}>
          Include my notes
        </Checkbox>
      )}
      <Problem text={problem} />
      <DialogActions>
        <button onClick={closeDialog}>Close</button>
        {hash ? (
          <>
            <button disabled={isBusy} onClick={stop}>
              Stop sharing
            </button>
            <button onClick={() => share(hash)}>Share link</button>
          </>
        ) : (
          <button disabled={isBusy || !isKnown} onClick={start}>
            Save and share
          </button>
        )}
      </DialogActions>
    </>
  );
}
