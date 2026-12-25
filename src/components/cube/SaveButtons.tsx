import { useSave } from '../../hooks/useSave.ts';
import { resetCube } from '../../state/cloud.ts';
import { ButtonRow } from '../shared/ButtonRow.tsx';

const LABELS = { saved: 'Saved', unsaved: 'Save to account', saving: 'Saving…' };

/** Saving to the account, and going back to what was saved. Only shown to people who are signed in. */
export function SaveButtons() {
  const { cloud, canReset, save } = useSave();
  if (cloud === 'none') {
    return null;
  }

  return (
    <ButtonRow>
      <button className="to-account" disabled={cloud !== 'unsaved'} onClick={save}>
        {LABELS[cloud]}
      </button>
      <button
        disabled={!canReset}
        title="Put this cube back to how it was last saved to your account"
        onClick={resetCube}
      >
        Reset changes
      </button>
    </ButtonRow>
  );
}
