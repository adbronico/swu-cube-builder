import type { CardList } from '../../logic/card-list.ts';
import { VIEWS, VIEW_KEYS, withView, type ViewKey } from '../../logic/filters.ts';
import type { SetFilters } from '../filters/pick-groups.ts';
import { Toggle } from '../shared/Toggle.tsx';

/** The card types with their counts: a menu on the phone layout, buttons on the PC layout. */
export function TypePicker({ list, setFilters }: { list: CardList; setFilters: SetFilters }) {
  const {
    counts,
    source,
    filters: { view },
  } = list;
  const pick = (key: ViewKey) => setFilters((old) => withView(old, key, source));
  return (
    <>
      <select
        id="type"
        aria-label="Card type"
        value={view}
        onChange={(event) => pick(event.target.value as ViewKey)}
      >
        {VIEW_KEYS.map((key) => (
          <option key={key} value={key}>
            {VIEWS[key].label} ({counts[key]})
          </option>
        ))}
      </select>
      <div className="bar" id="views" role="group" aria-label="Card type">
        {VIEW_KEYS.map((key) => (
          <Toggle key={key} on={key === view} onClick={() => pick(key)}>
            {VIEWS[key].label}
            <span>{counts[key]}</span>
          </Toggle>
        ))}
      </div>
    </>
  );
}
