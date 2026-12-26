import { useEffect } from 'react';
import { accountStore, isEditorStore } from '../../state/account.ts';
import { useStore } from '../../state/create-store.ts';
import { draftStore, startDraft } from '../../state/synergy-draft.ts';
import { showBuilder } from '../../state/view.ts';
import { useTask } from '../dialogs/account/useTask.ts';
import { SynergyEditor } from './SynergyEditor.tsx';

/** The page where editors make the synergy groups. The access rules keep everyone else from saving there. */
export function SynergyPage() {
  const isEditor = useStore(isEditorStore);
  const { status } = useStore(accountStore);
  const draft = useStore(draftStore);
  const { problem, run } = useTask();

  // The groups are read from the database when the page opens.
  useEffect(() => {
    if (isEditor) {
      void run(startDraft);
    }
  }, [isEditor, run]);

  if (isEditor && draft) {
    return <SynergyEditor draft={draft} />;
  }
  const isWaiting = isEditor || status === 'loading' || status === 'signedIn';
  const message = isWaiting
    ? 'Loading… Only editors can open this page.'
    : 'Sign in as an editor to change the groups.';
  return (
    <main className="shared">
      <p role="status">{problem || message}</p>
      <button onClick={showBuilder}>My cubes</button>
    </main>
  );
}
