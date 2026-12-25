import { useEffect, useState } from 'react';
import { useCardList } from '../hooks/useCardList.ts';
import { usePhone } from '../hooks/usePhone.ts';
import { useUndoKey } from '../hooks/useUndoKey.ts';
import { closeSlot, toggleSlot } from '../logic/filters.ts';
import { cap } from '../logic/text.ts';
import { openSharedCube } from '../state/sharing.ts';
import { CardArea } from './cards/CardArea.tsx';
import { CubePanel } from './cube/CubePanel.tsx';
import { SlotContext } from './cube/SlotContext.ts';
import { Dialogs } from './dialogs/Dialogs.tsx';
import { FilterPanel } from './filters/FilterPanel.tsx';
import { SaveBar } from './shared/SaveBar.tsx';
import { Toast } from './shared/Toast.tsx';
import { Toggle } from './shared/Toggle.tsx';

/** The three columns of the page. The phone layout shows one at a time, as tabs. */
const TABS = ['filters', 'cards', 'cube'] as const;
type Tab = (typeof TABS)[number];

export function App() {
  const [tab, setTab] = useState<Tab>('cards');
  const controls = useCardList();
  const { list, setFilters } = controls;
  const { slot } = list.filters;
  const phone = usePhone();

  useUndoKey();

  // Someone may open a share link, or paste one into the address bar of a page that is already open.
  useEffect(() => {
    const open = () => openSharedCube(() => setTab('cube'));
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);

  const slots = {
    slot,
    toggle: (clicked: string) => {
      setFilters((filters) => toggleSlot(filters, clicked));
      if (clicked !== slot) {
        setTab('cards');
      }
    },
    clear: () => setFilters(closeSlot),
  };

  return (
    <div className="app" data-tab={tab}>
      <nav className="tabs">
        {TABS.map((name) => (
          <Toggle key={name} on={name === tab} onClick={() => setTab(name)}>
            {cap(name)}
          </Toggle>
        ))}
      </nav>
      <FilterPanel filters={list.filters} setFilters={setFilters} />
      <CardArea controls={controls} visible={tab === 'cards'} />
      <SlotContext value={slots}>
        <CubePanel />
      </SlotContext>
      {phone && tab !== 'filters' && <SaveBar />}
      <Dialogs />
      <Toast />
    </div>
  );
}
