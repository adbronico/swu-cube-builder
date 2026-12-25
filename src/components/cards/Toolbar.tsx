import type { CardListControls } from '../../hooks/useCardList.ts';
import { usePhone } from '../../hooks/usePhone.ts';
import { AddAllButton } from './AddAllButton.tsx';
import { Pager } from './Pager.tsx';
import { QuickAspects, QuickCosts } from './QuickFilters.tsx';
import { ResetButton, SaveChoicesButton } from './SaveButtons.tsx';
import { SearchBox } from './SearchBox.tsx';
import { SortSelect } from './SortSelect.tsx';
import { TypePicker } from './TypePicker.tsx';
import { countCards } from './count-cards.ts';

/** Everything above the cards. style.css hides some of it on the phone layout, and the quick filters on a PC. */
export function Toolbar({ controls }: { controls: CardListControls }) {
  const { list, setFilters } = controls;
  const phone = usePhone();

  return (
    <header id="top">
      <TypePicker list={list} setFilters={setFilters} />
      <div className="bar">
        <span id="count" aria-live="polite">
          {countCards(list)}
        </span>
        <AddAllButton list={list} />
        <div className="save-bar">
          <ResetButton />
          <SaveChoicesButton />
        </div>
        <SortSelect order={list.filters.sort} setFilters={setFilters} />
        <QuickAspects list={list} setFilters={setFilters} />
      </div>
      {phone && <Pager controls={controls} />}
      <SearchBox text={list.filters.text} setFilters={setFilters} />
      <QuickCosts list={list} setFilters={setFilters} />
    </header>
  );
}
