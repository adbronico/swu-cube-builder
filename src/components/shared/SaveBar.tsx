import { useSave } from '../../hooks/useSave.ts';
import { resetCube } from '../../state/cloud.ts';

/** Resetting and saving the cube. On the phone layout it floats over the cards and the cube panel. */
export function SaveBar() {
  const { isSaving, ruledOut, canReset, hasChanges, saveAll } = useSave();

  return (
    <div className="save-bar">
      <button
        id="reset"
        disabled={!canReset}
        title="Put this cube back to how it was last saved"
        onClick={resetCube}
      >
        Reset unsaved changes
      </button>
      <button
        id="save"
        disabled={isSaving || !hasChanges}
        title="Save this cube, and hide the cards you have ruled out"
        onClick={saveAll}
      >
        Save choices{ruledOut > 0 && ` (${ruledOut})`}
      </button>
    </div>
  );
}
