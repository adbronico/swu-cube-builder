import { usePhone } from '../../hooks/usePhone.ts';
import type { CardList } from '../../logic/card-list.ts';
import { VIEWS, VIEW_KEYS, toggleView } from '../../logic/filters.ts';
import type { SetFilters } from '../filters/pick-groups.ts';
import { Toggle } from '../shared/Toggle.tsx';
import { TypeMenu } from './TypeMenu.tsx';

/** The card types with their counts, of which any number can be on: in a menu on the phone layout, in a bar on a PC. */
export function TypePicker({ list, setFilters }: { list: CardList; setFilters: SetFilters }) {
  const { counts, source, filters } = list;
  const phone = usePhone();
  const buttons = VIEW_KEYS.map((key) => (
    <Toggle
      key={key}
      on={filters.views.has(key)}
      onClick={() => setFilters((old) => toggleView(old, key, source))}
    >
      {VIEWS[key].label}
      <span>{counts[key]}</span>
    </Toggle>
  ));

  if (phone) {
    return <TypeMenu list={list}>{buttons}</TypeMenu>;
  }
  return (
    <div className="bar" id="views" role="group" aria-label="Card types">
      {buttons}
    </div>
  );
}
