import { useState } from 'react';
import { useCardList } from '../hooks/useCardList.ts';
import { useStore } from '../state/create-store.ts';
import { addSharedCube, sharedViewStore } from '../state/shared-cube.ts';
import { Builder, type Tab } from './Builder.tsx';
import { Dialogs } from './dialogs/Dialogs.tsx';
import { Toast } from './shared/Toast.tsx';
import { SharedPage } from './shared-cube/SharedPage.tsx';

/** The builder, or the cube from a share link while someone looks at it. */
export function App() {
  const view = useStore(sharedViewStore);
  // Kept here, so that the builder is as it was after someone looked at a cube.
  const [tab, setTab] = useState<Tab>('cards');
  const controls = useCardList();

  const addCopy = () => {
    if (view?.status === 'ready') {
      addSharedCube(view);
      setTab('cube');
    }
  };

  return (
    <>
      {view ? (
        <SharedPage key={view.hash} view={view} onAdd={addCopy} />
      ) : (
        <Builder controls={controls} tab={tab} setTab={setTab} />
      )}
      <Dialogs />
      <Toast />
    </>
  );
}
