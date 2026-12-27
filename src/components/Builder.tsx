import type { CardListControls } from '../hooks/useCardList.ts';
import { usePhone } from '../hooks/usePhone.ts';
import { useUndoKey } from '../hooks/useUndoKey.ts';
import { closeSlot, toggleSlot } from '../logic/filters.ts';
import { cap } from '../logic/text.ts';
import { CardArea } from './cards/CardArea.tsx';
import { CubePanel } from './cube/CubePanel.tsx';
import { SlotContext } from './cube/SlotContext.ts';
import { FilterPanel } from './filters/FilterPanel.tsx';
import { SaveBar } from './shared/SaveBar.tsx';
import { Toggle } from './shared/Toggle.tsx';

/** The three columns of the page. The phone layout shows one at a time, as tabs. */
const TABS = ['filters', 'cards', 'cube'] as const;
export type Tab = (typeof TABS)[number];

interface Props {
  controls: CardListControls;
  tab: Tab;
  setTab: (tab: Tab) => void;
}

/** The page for building your own cubes. */
export function Builder({ controls, tab, setTab }: Props) {
  const { list, setFilters, refresh } = controls;
  const { slot } = list.filters;
  const phone = usePhone();
  useUndoKey();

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
      <FilterPanel filters={list.filters} cube={list.source.cube} setFilters={setFilters} />
      <CardArea controls={controls} visible={tab === 'cards'} />
      <SlotContext value={slots}>
        <CubePanel />
      </SlotContext>
      {phone && tab !== 'filters' && <SaveBar refreshList={refresh} />}
    </div>
  );
}
