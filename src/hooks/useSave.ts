import { saveChoices, unsavedOut } from '../logic/cube.ts';
import { plural } from '../logic/text.ts';
import { cloudStore, savedCopy, saveToCloud } from '../state/cloud.ts';
import { useStore } from '../state/create-store.ts';
import { saveStatus } from '../state/save-status.ts';
import { cubeOf, editCube, saveLocally, useCubes } from '../state/store.ts';
import { toast } from '../state/toast.ts';

/** Saving to the account, or in this browser if nobody is signed in. */
export function useSave() {
  const cloud = useStore(cloudStore);
  const cube = cubeOf(useCubes());
  /** How many cards were ruled out, but not hidden yet. */
  const ruledOut = unsavedOut(cube);
  const canReset = cloud !== 'saving' && savedCopy() !== null;
  const isAccountBehind = cloud === 'unsaved' || cloud === 'linksBehind';
  const hasChanges = ruledOut > 0 || (cloud === 'none' ? canReset : isAccountBehind);

  const save = async () => {
    await saveToCloud();
    toast(saveStatus.get());
  };

  /** Hides the cards that were ruled out too. */
  const saveAll = () => {
    if (ruledOut) {
      editCube(saveChoices, `Hid ${plural(ruledOut, 'ruled-out card')}`);
    }
    if (cloud !== 'none') {
      void save();
      return;
    }
    saveLocally();
    if (!ruledOut) {
      toast('Choices saved');
    }
  };

  return { isSaving: cloud === 'saving', ruledOut, canReset, hasChanges, saveAll };
}
