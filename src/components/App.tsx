import { useState } from 'react';
import { useCardList } from '../hooks/useCardList.ts';
import { useLeaveWarning } from '../hooks/useLeaveWarning.ts';
import { useStore } from '../state/create-store.ts';
import { draftStore, isUnsaved } from '../state/synergy-draft.ts';
import { addSharedCube, viewStore } from '../state/view.ts';
import { Builder, type Tab } from './Builder.tsx';
import { Dialogs } from './dialogs/Dialogs.tsx';
import { SynergyPage } from './synergy/SynergyPage.tsx';
import { Toast } from './shared/Toast.tsx';
import { SharedPage } from './shared-cube/SharedPage.tsx';

/** The builder, or whatever the address asks for instead. */
export function App() {
  const view = useStore(viewStore);
  // Kept here, so that the builder is as it was after someone looked at a cube.
  const [tab, setTab] = useState<Tab>('cards');
  const controls = useCardList();
  // Here and not in the editor, because its unsaved changes stay while someone looks at another page.
  useLeaveWarning(isUnsaved(useStore(draftStore)));

  const addCopy = () => {
    if (view?.status === 'ready') {
      addSharedCube(view);
      setTab('cube');
    }
  };

  return (
    <>
      {!view && <Builder controls={controls} tab={tab} setTab={setTab} />}
      {view?.status === 'synergy' && <SynergyPage />}
      {view && view.status !== 'synergy' && (
        <SharedPage key={view.hash} view={view} onAdd={addCopy} />
      )}
      <Dialogs />
      <Toast />
    </>
  );
}
