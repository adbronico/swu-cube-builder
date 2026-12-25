import { plural } from '../logic/text.ts';
import { saveChoices, unsavedOut } from '../logic/cube.ts';
import { cloudStore, savedCopy, saveToCloud } from '../state/cloud.ts';
import { useStore } from '../state/create-store.ts';
import { saveStatus } from '../state/save-status.ts';
import { cubeOf, editCube, useCubes } from '../state/store.ts';
import { toast } from '../state/toast.ts';

/** Saving to the account, for the buttons that do it. */
export function useSave() {
  const cloud = useStore(cloudStore), ruledOut = unsavedOut(cubeOf(useCubes()));
  const canReset = cloud === 'unsaved' && savedCopy() !== null;
  const save = async () => { toast(await saveToCloud() ? 'Saved to your account' : saveStatus.get()); };
  /** Hides the cards that were ruled out too. */
  const saveAll = () => {
    if (ruledOut) editCube(saveChoices, `Hid ${plural(ruledOut, 'ruled-out card')}`);
    if (cloud !== 'none') void save();
  };
  return { cloud, ruledOut, canReset, save, saveAll };
}
