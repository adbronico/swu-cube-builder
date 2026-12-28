// The shapes of the data that the rest of the code passes around.

export type MainAspect = 'vigilance' | 'command' | 'aggression' | 'cunning';
export type Side = 'heroism' | 'villainy';
export type Aspect = MainAspect | Side;
export type Rarity = 'common' | 'uncommon' | 'rare' | 'legendary' | 'special';
export type CardType = 'leader' | 'base' | 'unit' | 'event' | 'upgrade';

export interface Printing {
  set: string;
  number: number;
  rarity: Rarity;
  img: string | null;
  back?: string;
}

/** A card as it is in the card files. */
export interface CardData {
  id: string;
  title: string;
  subtitle: string;
  type: CardType;
  cost: number | null;
  power: number | null;
  hp: number | null;
  unique: boolean;
  arena: 'ground' | 'space' | null;
  aspects: Aspect[];
  traits: string[];
  keywords: string[];
  text: string;
  /** A leader's deployed side. */
  backText: string;
  extraText: string;
  /** Power and HP given by a unit that can also be played as an upgrade. */
  upgrade?: [number, number];
  /** Oldest first. */
  printings: Printing[];
}

/** One of the files in data/. A card is in the file of the set it was first printed in. */
export interface CardSet {
  code: string;
  name: string;
  /** A date such as 2026-11-20, or null if none is announced. */
  released: string | null;
  cards: CardData[];
}

/** A row of the cube panel's aspect table: a primary aspect, several of them, or none. */
export type Row = MainAspect | 'multi' | 'none';
/** A column of that table. */
export type Column = Side | 'neutral';

/** A card with the facts that the page works out about it. */
export interface Card extends CardData {
  name: string;
  /** Which part of a cube it belongs to. */
  kind: 'leader' | 'base' | 'rareBase' | 'main';
  /** The one whose art is shown: the newest, unless another was picked. */
  printing: Printing;
  rarity: Rarity;
  row: Row;
  col: Column;
  rules: string;
  search: string;
  looksLikeRemoval: boolean;
}

export interface Goals {
  leader: number;
  /** The main deck, or the whole cube if its leaders count in the total. `deckGoals` tells them apart. */
  main: number;
}

/** How a cube is drafted. Leaders are never in the packs: they are drafted before. */
export interface Draft {
  /** Packs for each player. */
  packs: number;
  /** Cards in a pack. */
  size: number;
  /** Whether the main target includes the leaders. */
  leadersInTotal: boolean;
}

/** A card and how many of it there are. */
export interface CountedCard {
  card: Card;
  count: number;
}

/** Extra rules that a cube can have. Each is off unless someone switches it on. */
export interface Modifications {
  /** Whether leaders come with cards of their own. */
  packagedCards: boolean;
  /** How many of which cards come with each leader, by their ids. Kept, but not used, while that is off or the leader is out. */
  packages: Record<string, Record<string, number>>;
}

export interface Cube {
  id: string;
  name: string;
  /** A sentence or two. */
  description: string;
  /** Drafting instructions, design ideas and so on, in Markdown. */
  notes: string;
  /** Each card once. */
  cards: string[];
  /** Whether there is only one of each card. */
  singleton: boolean;
  /** How many of a card there are, if more than one. Kept, but not counted, while the cube is singleton. */
  copies: Record<string, number>;
  /** Which printing was added, as a code such as SOR_005. Cards without one here show their newest. */
  printings: Record<string, string>;
  goals: Goals;
  draft: Draft;
  aspects: MainAspect[];
  /** Left out until one is picked. */
  alignment?: Side | 'both';
  /** Whether rare bases are drafted from the packs. */
  rareBases: boolean;
  uncapLeaders: boolean;
  modifications: Modifications;
  /** Theme words, by the aspects they are for. */
  themes: Record<string, string>;
  /** Ruled-out cards. True once "Save choices" has hidden them. */
  out: Record<string, boolean>;
}

/** Everything that is saved and synced. */
export interface CubeData {
  cubes: Cube[];
  /** Corrections to which cards count as removal. */
  removal: Record<string, boolean>;
}
