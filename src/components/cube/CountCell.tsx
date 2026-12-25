import { use } from 'react';
import { inSlot, type Source } from '../../logic/filters.ts';
import type { Card } from '../../types.ts';
import { Toggle } from '../shared/Toggle.tsx';
import { progress } from './Bar.tsx';
import { SlotContext } from './SlotContext.ts';

interface Props { cards: Card[]; source: Source; slot: string; name: string; goal?: number }

/** A count in a table, which shows its cards when clicked. Without a target it is only a count. */
export function CountCell({ cards, source, slot, name, goal }: Props) {
  const slots = use(SlotContext), n = cards.filter((c) => inSlot(c, slot, source)).length;
  return <td><Toggle on={slots.slot === slot} aria-label={`${name}: ${n}${goal === undefined ? '' : ` of ${goal}`}`}
    className={goal === undefined ? (n ? '' : 'zero') : progress(n, goal)} onClick={() => slots.toggle(slot)}>{n}{goal ? ` / ${goal}` : ''}</Toggle></td>;
}
