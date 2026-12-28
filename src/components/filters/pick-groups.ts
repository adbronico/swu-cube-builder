import { ASPECTS, KEYWORDS, RARITIES, inYearRows, sets } from '../../logic/cards.ts';
import type { Filters, PickGroup } from '../../logic/filters.ts';
import { cap } from '../../logic/text.ts';

/** One filter button. */
export interface PickOption {
  value: string;
  label: string;
  tip?: string;
  /** Shows this aspect's icon. */
  aspect?: string;
}
export type SetFilters = (change: (filters: Filters) => Filters) => void;

/** The last one stands for every higher cost too. */
export const COSTS: PickOption[] = ['0', '1', '2', '3', '4', '5', '6', '7', '8'].map((cost) => ({
  value: cost,
  label: cost === '8' ? '8+' : cost,
}));

interface Group {
  group: PickGroup;
  title: string;
  rows: PickOption[][];
}
/** The first groups of filter buttons, in the order they are shown. */
export const PICK_GROUPS: Group[] = [
  {
    group: 'set',
    title: 'Set',
    rows: inYearRows(sets).map((row) =>
      row.map((set) => ({ value: set.code, label: set.code, tip: set.name })),
    ),
  },
  {
    group: 'show',
    title: 'Show',
    rows: [
      [
        { value: 'in', label: 'In cube' },
        {
          value: 'packaged',
          label: 'With leader',
          tip: 'Packaged cards, which come with a leader',
        },
        { value: 'maybe', label: 'Undecided' },
        { value: 'cut', label: 'Ruled out' },
      ],
    ],
  },
  {
    group: 'aspect',
    title: 'Aspect',
    rows: [
      [
        ...ASPECTS.map((aspect) => ({
          value: aspect,
          label: cap(aspect),
          aspect,
        })),
        { value: 'none', label: 'No aspect' },
        {
          value: 'multi',
          label: 'Multi-aspect',
          tip: 'Cards with two or more different aspects, besides Heroism and Villainy',
        },
      ],
    ],
  },
  {
    group: 'outside',
    title: 'Outside this cube',
    rows: [
      [
        {
          value: 'any',
          label: 'Show other cards too',
          tip: 'Also show cards from the alignment and aspects this cube does not use',
        },
      ],
    ],
  },
  {
    group: 'mode',
    title: 'Aspect match',
    rows: [
      [
        { value: 'all', label: 'Has all' },
        { value: 'only', label: 'Only these' },
      ],
    ],
  },
  { group: 'cost', title: 'Cost', rows: [COSTS] },
  {
    group: 'rarity',
    title: 'Rarity',
    rows: [RARITIES.map((rarity) => ({ value: rarity, label: cap(rarity) }))],
  },
];
/** The groups for keywords, which are shown last. */
export const KEYWORD_GROUPS: Group[] = [
  {
    group: 'keyword',
    title: 'Keyword',
    rows: [
      [
        { value: 'any', label: 'Any keyword', tip: 'Cards that have at least one keyword' },
        ...KEYWORDS.map((keyword) => ({ value: keyword, label: cap(keyword) })),
      ],
    ],
  },
  {
    group: 'keywordMode',
    title: 'Keyword match',
    rows: [
      [
        {
          value: 'all',
          label: 'Has all',
          tip: 'Only cards with every keyword picked. Turn off for cards with at least one of them',
        },
      ],
    ],
  },
];
