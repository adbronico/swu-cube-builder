import { useSave } from '../../hooks/useSave.ts';
import { resetCube } from '../../state/cloud.ts';

/** Takes the cube back to how it was last saved: in the account, or else in this browser. */
export function ResetButton() {
  const { canReset } = useSave();

  return (
    <button
      id="reset"
      disabled={!canReset}
      title="Put this cube back to how it was last saved"
      onClick={resetCube}
    >
      Reset unsaved changes
    </button>
  );
}

/** Saves the cube, to the account for people who are signed in, and hides the cards that were ruled out. */
export function SaveChoicesButton() {
  const { cloud, ruledOut, hasChanges, saveAll } = useSave();
  const title =
    cloud === 'none'
      ? 'Keep your changes, and hide the cards you have ruled out'
      : 'Hide the cards you have ruled out, and save to your account';

  return (
    <button id="save" disabled={cloud === 'saving' || !hasChanges} title={title} onClick={saveAll}>
      Save choices{ruledOut > 0 && ` (${ruledOut})`}
    </button>
  );
}
