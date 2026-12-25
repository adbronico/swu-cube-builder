import { use } from 'react';
import { inSlot, type Source } from '../../logic/filters.ts';
import type { Card } from '../../types.ts';
import { Toggle } from '../shared/Toggle.tsx';
import { SlotContext } from './SlotContext.ts';
import { progress } from './progress.ts';

interface Props {
  cards: Card[];
  source: Source;
  slot: string;
  name: string;
  /** Without a target it is only a count. */
  goal?: number;
}

/** A count in a table, which shows its cards when clicked. */
export function CountCell({ cards, source, slot, name, goal }: Props) {
  const slots = use(SlotContext);
  const count = cards.filter((card) => inSlot(card, slot, source)).length;
  const label = goal === undefined ? `${name}: ${count}` : `${name}: ${count} of ${goal}`;

  return (
    <td>
      <Toggle
        on={slots.slot === slot}
        aria-label={label}
        className={progress(count, goal ?? Infinity)}
        onClick={() => slots.toggle(slot)}
      >
        {goal ? `${count} / ${goal}` : count}
      </Toggle>
    </td>
  );
}
