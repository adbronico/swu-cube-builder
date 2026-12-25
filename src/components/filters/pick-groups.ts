import { MAIN, RARITIES, SIDE, sets } from '../../logic/cards.ts';
import type { Filters, PickGroup } from '../../logic/filters.ts';
import { cap } from '../../logic/text.ts';

export interface PickOption { value: string; label: string; tip?: string; aspect?: string }
export type SetFilters = (change: (filters: Filters) => Filters) => void;

export const COSTS: PickOption[] = ['0', '1', '2', '3', '4', '5', '6', '7', '8'].map((n) => ({ value: n, label: n === '8' ? '8+' : n }));

/** The groups of filter buttons, in the order they are shown. */
export const PICK_GROUPS: { group: PickGroup; title: string; options: PickOption[] }[] = [
  { group: 'set', title: 'Set', options: sets.map((s) => ({ value: s.code, label: s.code, tip: s.name })) },
  { group: 'show', title: 'Show', options: [{ value: 'in', label: 'In cube' }, { value: 'maybe', label: 'Undecided' }, { value: 'cut', label: 'Ruled out' }] },
  { group: 'aspect', title: 'Aspect', options: [...[...MAIN, ...SIDE].map((a) => ({ value: a, label: cap(a), aspect: a })), { value: 'none', label: 'No aspect' }] },
  { group: 'outside', title: 'Outside this cube', options: [{ value: 'any', label: 'Show other cards too', tip: 'Also show cards from the alignment and aspects this cube does not use' }] },
  { group: 'mode', title: 'Aspect match', options: [{ value: 'all', label: 'Has all' }, { value: 'only', label: 'Only these' }] },
  { group: 'cost', title: 'Cost', options: COSTS },
  { group: 'rarity', title: 'Rarity', options: RARITIES.map((r) => ({ value: r, label: cap(r) })) },
];
