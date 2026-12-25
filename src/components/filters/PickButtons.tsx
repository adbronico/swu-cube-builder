import { togglePick, type Filters, type PickGroup } from '../../logic/filters.ts';
import { Dot } from '../shared/Dot.tsx';
import { Section } from '../shared/Section.tsx';
import { Toggle } from '../shared/Toggle.tsx';
import type { PickOption, SetFilters } from './pick-groups.ts';

interface Props {
  title: string;
  group: PickGroup;
  rows: PickOption[][];
  filters: Filters;
  setFilters: SetFilters;
}

/** A titled group of filter buttons. */
export function PickButtons({ title, group, rows, filters, setFilters }: Props) {
  const picked = filters.picks[group];
  const toggle = (value: string) => setFilters((old) => togglePick(old, group, value));

  return (
    <Section title={title}>
      <div className="chip-rows" role="group" aria-label={title}>
        {rows.map((row) => (
          <div key={row[0].value} className="chips">
            {row.map(({ value, label, tip, aspect }) => (
              <Toggle key={value} title={tip} on={picked.has(value)} onClick={() => toggle(value)}>
                {aspect && <Dot aspect={aspect} />}
                {label}
              </Toggle>
            ))}
          </div>
        ))}
      </div>
    </Section>
  );
}
