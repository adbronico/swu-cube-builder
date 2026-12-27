import type { CardListControls } from '../../hooks/useCardList.ts';
import { usePhone } from '../../hooks/usePhone.ts';
import { SaveBar } from '../shared/SaveBar.tsx';
import { SearchBox } from '../shared/SearchBox.tsx';
import { AddAllButton } from './AddAllButton.tsx';
import { Pager } from './Pager.tsx';
import { QuickAspects, QuickCosts } from './QuickFilters.tsx';
import { RuleOutAllButton } from './RuleOutAllButton.tsx';
import { SortSelect } from './SortSelect.tsx';
import { TypePicker } from './TypePicker.tsx';
import { countCards } from './count-cards.ts';

/** Everything above the cards. style.css hides some of it on the phone layout, and the quick filters on a PC. */
export function Toolbar({ controls }: { controls: CardListControls }) {
  const { list, setFilters, refresh } = controls;
  const phone = usePhone();
  const search = (text: string) => setFilters((old) => ({ ...old, text }));

  return (
    <header id="top">
      <TypePicker list={list} setFilters={setFilters} />
      <div className="bar">
        <span id="count" aria-live="polite">
          {countCards(list)}
        </span>
        <AddAllButton list={list} />
        <RuleOutAllButton list={list} />
        {!phone && <SaveBar refreshList={refresh} />}
        <SortSelect order={list.filters.sort} setFilters={setFilters} />
        <QuickAspects list={list} setFilters={setFilters} />
      </div>
      {phone && <Pager controls={controls} />}
      <div id="search">
        <SearchBox text={list.filters.text} onSearch={search} />
      </div>
      <QuickCosts list={list} setFilters={setFilters} />
    </header>
  );
}
