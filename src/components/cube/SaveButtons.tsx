import { useSave } from '../../hooks/useSave.ts';
import { resetCube } from '../../state/cloud.ts';

const LABELS = { saved: 'Saved', unsaved: 'Save to account', saving: 'Saving…' };

/** Saving to the account, and going back to what was saved, if the person is signed in. */
export function SaveButtons() {
  const { cloud, canReset, save } = useSave();
  return cloud !== 'none' && <div className="row">
    <button className="to-account" disabled={cloud !== 'unsaved'} onClick={save}>{LABELS[cloud]}</button>
    <button disabled={!canReset} title="Put this cube back to how it was last saved to your account" onClick={resetCube}>Reset changes</button>
  </div>;
}
