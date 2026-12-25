import { saveChoices, unsavedOut } from '../logic/cube.ts';
import { plural } from '../logic/text.ts';
import { cloudStore, savedCopy, saveToCloud } from '../state/cloud.ts';
import { useStore } from '../state/create-store.ts';
import { saveStatus } from '../state/save-status.ts';
import { cubeOf, editCube, saveLocally, useCubes } from '../state/store.ts';
import { toast } from '../state/toast.ts';

/** Saving to the account, or in this browser if nobody is signed in, for the buttons that do it. */
export function useSave() {
  const cloud = useStore(cloudStore);
  const cube = cubeOf(useCubes());
  /** How many cards were ruled out, but not hidden yet. */
  const ruledOut = unsavedOut(cube);
  const canReset = cloud !== 'saving' && savedCopy() !== null;
  const hasChanges = ruledOut > 0 || (cloud === 'none' ? canReset : cloud === 'unsaved');

  const save = async () => {
    const isSaved = await saveToCloud();
    toast(isSaved ? 'Saved to your account' : saveStatus.get());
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

  return { cloud, ruledOut, canReset, hasChanges, save, saveAll };
}
