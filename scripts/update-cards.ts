// Downloads every Star Wars: Unlimited card from the official card database and writes data/, with one
// file per set.
//
//   node scripts/update-cards.ts [path-to-forceteki]
//
// If a Forceteki checkout is found (at that path, in FORCETEKI_DIR, or next to this project), its data corrections are
// applied too. Nothing in the checkout is changed. Without one, the official data is used as it is.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { cardSets as oldSets } from '../data/index.ts';
import type { CardData, CardSet, Printing } from '../src/types.ts';
import { DATA_DIR, writeCardFiles } from './card-files.ts';

const API = 'https://back.starwarsunlimited.com/api/card-database/cards';
/** The database's ids for original printings and reprints. Variant art is skipped. */
const PRINTING_TYPES = ['6abba2785c798b153098e0d9', '6abba2795c798b153098e0db'];
const GROUPS = ['leaders', 'bases', 'other'] as const;
const PAGE_SIZE = 300;
const MAX_ATTEMPTS = 3;
const PROJECT = path.dirname(import.meta.dirname);

// ---------- what the card database sends ----------
interface Named {
  name: string;
}
interface Media {
  url?: string;
  sizes?: { w400?: { url?: string } };
}
interface ApiCard {
  title: string;
  subtitle?: string;
  types: { slug: CardData['type'] }[];
  cost?: number;
  power: number | null;
  hp: number | null;
  unique?: boolean;
  arenas?: Named[];
  aspects?: Named[];
  traits?: Named[];
  keywords?: Named[];
  abilityText_html?: string;
  auxiliaryText_html?: string;
  reverse?: { cost?: number; abilityText_html?: string };
}
interface ApiPrinting {
  card: ApiCard;
  cardNumber: number;
  set: { code: string; name: string; releaseDate?: string };
  rarity: { slug: Printing['rarity'] };
  cardImage?: Media;
  reverse?: { cardImage?: Media };
}
type Page = Record<
  (typeof GROUPS)[number],
  { totalPages: number; totalDocs: number; docs: ApiPrinting[] }
>;

// ---------- download ----------
async function getPage(type: string, page: number): Promise<Page> {
  const url = `${API}?locale=en&limit=${PAGE_SIZE}&page=${page}&filters[printingType]=${type}`;
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return (await response.json()) as Page;
    } catch (error) {
      if (attempt === MAX_ATTEMPTS) {
        throw new Error(`Card download failed (${(error as Error).message}): ${url}`);
      }
      await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
    }
  }
}

/** Every printing of one type. Fails if any are missing, so that a bad download never replaces the card files. */
async function getPrintings(type: string): Promise<ApiPrinting[]> {
  const first = await getPage(type, 1);
  const count = Math.max(...GROUPS.map((group) => first[group].totalPages));
  const rest = await Promise.all(
    Array.from({ length: count - 1 }, (_item, index) => getPage(type, index + 2)),
  );
  const pages = [first, ...rest];
  for (const group of GROUPS) {
    const { totalDocs } = first[group];
    const received = pages.reduce((sum, page) => sum + page[group].docs.length, 0);
    if (!received || received !== totalDocs) {
      throw new Error(`Incomplete download: ${received} of ${totalDocs} ${group}`);
    }
  }

  return pages.flatMap((page) => GROUPS.flatMap((group) => page[group].docs));
}

// ---------- text ----------
const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};
/** Replaces curly quotes. */
const straight = (text: string) => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');

/** An icon as words: "cost_2" becomes "2 resources", and "aggression" becomes "Aggression". */
function iconText(icon: string): string {
  const [, cost] = /^cost_(\d+)$/.exec(icon) ?? [];
  if (cost) {
    return cost === '1' ? '1 resource' : `${cost} resources`;
  }
  return icon[0].toUpperCase() + icon.slice(1);
}

/** The character for an HTML entity such as &amp; or &#39;. One that is not known stays as it is. */
function decodeEntity(entity: string, name: string): string {
  if (!name.startsWith('#')) {
    return ENTITIES[name.toLowerCase()] ?? entity;
  }
  const isHex = /^#x/i.test(name);
  return String.fromCodePoint(isHex ? parseInt(name.slice(2), 16) : Number(name.slice(1)));
}

/** Takes out double spaces, and the spaces that icons leave inside brackets and before punctuation. */
const tidySpaces = (line: string) =>
  line
    .replace(/\s+/g, ' ')
    .replace(/([[(]) /g, '$1')
    .replace(/ ([\]),.:;])/g, '$1')
    .trim();

/** Turns a card's text from HTML into plain lines. */
export function plainText(html = ''): string {
  const text = html
    .replace(/<i\b[^>]*data-icon="([^"]*)"[^>]*>.*?<\/i>/g, (_tag, icon) => ` ${iconText(icon)} `)
    .replace(/<br\s*\/?>|<\/(p|li|h\d)>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#x?[\da-f]+|\w+);/gi, decodeEntity);
  return straight(text).split('\n').map(tidySpaces).filter(Boolean).join('\n');
}

/** The id of a card, the same as Forceteki uses. It is the same for all of a card's printings. */
export const internalName = (title: string, subtitle: string) =>
  (title + (subtitle ? `#${subtitle}` : ''))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\w\s#]|_/g, '')
    .replace(/\s/g, '-');

// ---------- Forceteki (optional) ----------
/** The parts of Forceteki's corrections used here. */
interface Patches {
  fieldPatchSources: Record<string, Record<string, { fields?: Record<string, unknown> }>>;
  nameCorrections: Record<string, { title?: string }>;
  upgradeStats: Record<string, [number, number]>;
  uniqueSymbol: Record<string, string[]>;
}

function loadForceteki(): { patches: Patches; dir: string } | null {
  const candidates = [
    process.argv[2],
    process.env.FORCETEKI_DIR,
    path.join(PROJECT, '..', 'forceteki'),
  ].filter((folder) => folder !== undefined);
  const dir = candidates.find((folder) =>
    fs.existsSync(path.join(folder, 'scripts/cardData/patches/index.ts')),
  );
  if (!dir) {
    console.warn('No Forceteki checkout found: using the official data without corrections.');
    return null;
  }

  try {
    const require = createRequire(path.join(path.resolve(dir), 'package.json'));
    require('ts-node').register({ transpileOnly: true, cwd: path.resolve(dir) });
    const patches = require('./scripts/cardData/patches/index.ts');
    return { patches, dir };
  } catch (error) {
    console.warn(
      `Could not read Forceteki's corrections (${(error as Error).message.split('\n')[0]}): using the official data as it is.`,
    );
    return null;
  }
}

/** What Forceteki calls some of the fields. */
const FIELD_NAMES: Record<string, string> = {
  deployBox: 'backText',
  pilotText: 'extraText',
  epicAction: 'extraText',
};

/** Applies Forceteki's corrections to a card. */
function applyPatches(card: CardData, patches: Patches): void {
  const fields = card as unknown as Record<string, unknown>;
  for (const source of Object.values(patches.fieldPatchSources)) {
    for (const [field, value] of Object.entries(source[card.id]?.fields ?? {})) {
      fields[FIELD_NAMES[field] ?? field] = value;
    }
  }

  const stats = patches.upgradeStats[card.id];
  if (stats) {
    if (card.type === 'upgrade') {
      [card.power, card.hp] = stats;
    } else {
      card.upgrade = stats;
    }
  }

  for (const field of patches.uniqueSymbol[card.id] ?? []) {
    const key = FIELD_NAMES[field] ?? field;
    const text = fields[key];
    if (typeof text === 'string') {
      fields[key] = text.replace(/Cunning(?: \((?:non-)?unique\))?/, 'unique');
    }
  }
}

// ---------- build ----------
const names = (list?: Named[]) => (list ?? []).map((item) => straight(item.name).toLowerCase());
const image = (media?: Media) => media?.sizes?.w400?.url ?? media?.url ?? null;

function buildCard(listed: ApiCard, patches?: Patches): CardData {
  const subtitle = straight(listed.subtitle ?? '');
  const title = straight(
    patches?.nameCorrections[internalName(listed.title, subtitle)]?.title ?? listed.title,
  );
  const type = listed.types[0]?.slug;
  const leader = type === 'leader';
  const card: CardData = {
    id: internalName(title, subtitle),
    title,
    subtitle,
    type,
    cost: (leader ? listed.reverse?.cost : listed.cost) ?? null,
    power: type === 'event' || type === 'base' ? null : listed.power,
    hp: type === 'event' ? null : listed.hp,
    unique: listed.unique === true,
    arena: (names(listed.arenas)[0] as CardData['arena']) ?? null,
    aspects: names(listed.aspects) as CardData['aspects'],
    traits: names(listed.traits),
    keywords: names(listed.keywords),
    text: plainText(listed.abilityText_html),
    backText: leader ? plainText(listed.reverse?.abilityText_html) : '',
    extraText: plainText(listed.auxiliaryText_html),
    printings: [],
  };

  if (patches) {
    applyPatches(card, patches);
  } else if (type === 'upgrade') {
    // The database says 0/0 for every upgrade. Unknown is better than wrong.
    card.power = null;
    card.hp = null;
  }
  return card;
}

/** Cubes store cards by id, so a card whose id is gone would drop out of them. That should be noticed, not silent. */
function reportLostCards(cards: CardData[]): void {
  const ids = new Set(cards.map((card) => card.id));
  const lost = oldSets
    .flatMap((set) => set.cards)
    .filter((card) => !ids.has(card.id))
    .map((card) => card.id);
  if (lost.length) {
    console.warn(
      `Warning: ${lost.length} cards from the old list are gone or renamed, and will be missing from cubes that use them:\n  ${lost.join('\n  ')}`,
    );
  }
}

async function main(): Promise<void> {
  console.log('Downloading cards...');
  const printings = (await Promise.all(PRINTING_TYPES.map(getPrintings))).flat();
  const forceteki = loadForceteki();

  const setInfo = new Map<string, { code: string; name: string; date: string }>();
  for (const { set } of printings) {
    setInfo.set(set.code, {
      code: set.code,
      name: set.name,
      date: set.releaseDate?.slice(0, 10) ?? '9999',
    });
  }
  const dateOf = (printing: ApiPrinting) => setInfo.get(printing.set.code)!.date;

  const cards = new Map<string, CardData>();
  printings.sort((a, b) => dateOf(a).localeCompare(dateOf(b)) || a.cardNumber - b.cardNumber);
  for (const { card: listed, set, cardNumber, rarity, cardImage, reverse } of printings) {
    const built = buildCard(listed, forceteki?.patches);
    const card = cards.get(built.id) ?? built;
    cards.set(card.id, card);

    const isListed = card.printings.some(
      (printing) => printing.set === set.code && printing.number === cardNumber,
    );
    if (!isListed) {
      card.printings.push({
        set: set.code,
        number: cardNumber,
        rarity: rarity.slug,
        img: image(cardImage),
        back: image(reverse?.cardImage) ?? undefined,
      });
    }
  }

  // A card goes in the file of the set it was first printed in. Its later printings are listed with it.
  const sets: CardSet[] = [...setInfo.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(({ code, name, date }) => ({
      code,
      name,
      released: date === '9999' ? null : date,
      cards: [...cards.values()].filter((card) => card.printings[0].set === code),
    }));
  reportLostCards([...cards.values()]);
  writeCardFiles(sets, new Date().toISOString().slice(0, 10));
  console.log(
    `${cards.size} cards from ${sets.length} sets written to ${DATA_DIR}${forceteki ? `, with corrections from ${forceteki.dir}` : ''}`,
  );
}

if (import.meta.main) {
  await main();
}
