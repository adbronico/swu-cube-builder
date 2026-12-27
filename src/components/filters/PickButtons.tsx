import {
  canDouble,
  cycleAspect,
  timesPicked,
  togglePick,
  type Filters,
  type PickGroup,
  type Source,
} from '../../logic/filters.ts';
import { AspectToggle } from '../shared/AspectToggle.tsx';
import { Section } from '../shared/Section.tsx';
import { Toggle } from '../shared/Toggle.tsx';
import type { PickOption, SetFilters } from './pick-groups.ts';

interface Props {
  title: string;
  group: PickGroup;
  rows: PickOption[][];
  filters: Filters;
  source: Source;
  setFilters: SetFilters;
}

/** A titled group of filter buttons. */
export function PickButtons({ title, group, rows, filters, source, setFilters }: Props) {
  const picked = filters.picks[group];
  const toggle = (value: string) => setFilters((old) => togglePick(old, group, value));

  return (
    <Section title={title}>
      <div className="chip-rows" role="group" aria-label={title}>
        {rows.map((row) => (
          <div key={row[0].value} className="chips">
            {row.map(({ value, label, tip, aspect }) =>
              aspect ? (
                <AspectToggle
                  key={value}
                  aspect={aspect}
                  times={timesPicked(filters, aspect)}
                  canDouble={canDouble(filters, aspect, source)}
                  onClick={() => setFilters((old) => cycleAspect(old, aspect, source))}
                >
                  {label}
                </AspectToggle>
              ) : (
                <Toggle
                  key={value}
                  title={tip}
                  on={picked.has(value)}
                  onClick={() => toggle(value)}
                >
                  {label}
                </Toggle>
              ),
            )}
          </div>
        ))}
      </div>
    </Section>
  );
}
