import { useEffect, useEffectEvent, useState } from 'react';
import { useCardList } from '../hooks/useCardList.ts';
import { toggleSlot } from '../logic/filters.ts';
import { cap } from '../logic/text.ts';
import { openSharedCube } from '../state/sharing.ts';
import { undo } from '../state/store.ts';
import { CardArea } from './cards/CardArea.tsx';
import { CubePanel } from './cube/CubePanel.tsx';
import { SlotContext } from './cube/SlotContext.ts';
import { Dialogs } from './dialogs/Dialogs.tsx';
import { FilterPanel } from './filters/FilterPanel.tsx';
import { Toast } from './shared/Toast.tsx';
import { Toggle } from './shared/Toggle.tsx';

const TABS = ['filters', 'cards', 'cube'] as const;
type Tab = typeof TABS[number];

export function App() {
  const [tab, setTab] = useState<Tab>('cards'); // the phone layout shows one part at a time
  const controls = useCardList(), { list, setFilters } = controls, { slot } = list.filters;

  useEffect(() => {
    const open = () => openSharedCube(() => setTab('cube'));
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);
  useUndoKey();

  const slots = {
    slot,
    toggle: (clicked: string) => {
      setFilters((filters) => toggleSlot(filters, clicked));
      if (clicked !== slot) setTab('cards');
    },
    clear: () => setFilters((filters) => ({ ...filters, slot: null })),
  };

  return <div className="app" data-tab={tab}>
    <nav className="tabs">{TABS.map((name) => <Toggle key={name} on={name === tab} onClick={() => setTab(name)}>{cap(name)}</Toggle>)}</nav>
    <FilterPanel filters={list.filters} setFilters={setFilters} />
    <CardArea controls={controls} visible={tab === 'cards'} />
    <SlotContext value={slots}><CubePanel /></SlotContext>
    <Dialogs />
    <Toast />
  </div>;
}

/** Ctrl+Z takes back the last change, except while typing. */
function useUndoKey() {
  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || e.key !== 'z' || /INPUT|TEXTAREA/.test((e.target as Element).tagName)) return;
    e.preventDefault();
    undo();
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKeyDown(e);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);
}
