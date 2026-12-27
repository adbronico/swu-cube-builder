import { useSave } from '../../hooks/useSave.ts';
import { resetCube } from '../../state/cloud.ts';

interface Props {
  /** Brings the list of cards up to date with the choices. */
  refreshList: () => void;
}

/** Resetting and saving the cube. On the phone layout it floats over the cards and the cube panel. */
export function SaveBar({ refreshList }: Props) {
  const { isSaving, ruledOut, canReset, hasChanges, saveAll } = useSave();

  const reset = () => {
    resetCube();
    refreshList();
  };
  const save = () => {
    saveAll();
    refreshList();
  };

  return (
    <div className="save-bar">
      <button
        id="reset"
        disabled={!canReset}
        title="Put this cube back to how it was last saved"
        onClick={reset}
      >
        Reset unsaved changes
      </button>
      <button
        id="save"
        disabled={isSaving || !hasChanges}
        title="Save this cube, and put away the cards you have decided on"
        onClick={save}
      >
        Save choices{ruledOut > 0 && ` (${ruledOut})`}
      </button>
    </div>
  );
}
