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
const PRINTING_TYPES = ['6abba2785c798b153098e0d9', '6abba2795c798b153098e0db']; // Original, Reprint (variant art is skipped)
const GROUPS = ['leaders', 'bases', 'other'] as const;
const PAGE_SIZE = 300;
const PROJECT = path.dirname(import.meta.dirname);

// ---------- what the card database sends ----------
interface Named { name: string }
interface Media { url?: string; sizes?: { w400?: { url?: string } } }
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
type Page = Record<typeof GROUPS[number], { totalPages: number; totalDocs: number; docs: ApiPrinting[] }>;

// ---------- download ----------
async function getPage(type: string, page: number): Promise<Page> {
  const url = `${API}?locale=en&limit=${PAGE_SIZE}&page=${page}&filters[printingType]=${type}`;
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json() as Page;
    } catch (e) {
      if (attempt === 3) throw new Error(`Card download failed (${(e as Error).message}): ${url}`);
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
}

async function getPrintings(type: string): Promise<ApiPrinting[]> {
  const first = await getPage(type, 1);
  const count = Math.max(...GROUPS.map((g) => first[g].totalPages));
  const rest = await Promise.all(Array.from({ length: count - 1 }, (_, i) => getPage(type, i + 2)));
  const pages = [first, ...rest];
  for (const g of GROUPS) {
    const got = pages.reduce((n, p) => n + p[g].docs.length, 0);
    if (!got || got !== first[g].totalDocs) throw new Error(`Incomplete download: ${got} of ${first[g].totalDocs} ${g}`);
  }
  return pages.flatMap((p) => GROUPS.flatMap((g) => p[g].docs));
}

// ---------- text ----------
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const straight = (s: string) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');

export function plainText(html?: string): string {
  if (!html) return '';
  return straight(html
    .replace(/<i\b[^>]*data-icon="([^"]*)"[^>]*>.*?<\/i>/g, (_, icon: string) => {
      const cost = /^cost_(\d+)$/.exec(icon);
      return ` ${cost ? `${cost[1]} resource${cost[1] === '1' ? '' : 's'}` : icon[0].toUpperCase() + icon.slice(1)} `;
    })
    .replace(/<br\s*\/?>|<\/(p|li|h\d)>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#x?[\da-f]+|\w+);/gi, (all, n: string) => (n[0] !== '#'
      ? ENTITIES[n.toLowerCase()] ?? all
      : String.fromCodePoint(/^#x/i.test(n) ? parseInt(n.slice(2), 16) : Number(n.slice(1))))))
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').replace(/([[(]) /g, '$1').replace(/ ([\]),.:;])/g, '$1').trim())
    .filter(Boolean)
    .join('\n');
}

// Same key Forceteki uses to identify a card across its printings.
export const internalName = (title: string, subtitle: string) => (title + (subtitle ? `#${subtitle}` : ''))
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\w\s#]|_/g, '').replace(/\s/g, '-');

// ---------- Forceteki (optional) ----------
/** The parts of Forceteki's corrections used here. */
interface Patches {
  fieldPatchSources: Record<string, Record<string, { fields?: Record<string, unknown> }>>;
  nameCorrections: Record<string, { title?: string }>;
  upgradeStats: Record<string, [number, number]>;
  uniqueSymbol: Record<string, string[]>;
}

function loadForceteki(): { patches: Patches; dir: string } | null {
  const candidates = [process.argv[2], process.env.FORCETEKI_DIR, path.join(PROJECT, '..', 'forceteki')].filter((d) => d !== undefined);
  const dir = candidates.find((d) => fs.existsSync(path.join(d, 'scripts/cardData/patches/index.ts')));
  if (!dir) {
    console.warn('No Forceteki checkout found: using the official data without corrections.');
    return null;
  }
  try {
    const require = createRequire(path.join(path.resolve(dir), 'package.json'));
    require('ts-node').register({ transpileOnly: true, cwd: path.resolve(dir) });
    const patches = require('./scripts/cardData/patches/index.ts');
    return { patches, dir };
  } catch (e) {
    console.warn(`Could not read Forceteki's corrections (${(e as Error).message.split('\n')[0]}): using the official data as it is.`);
    return null;
  }
}

const FIELD_NAMES: Record<string, string> = { deployBox: 'backText', pilotText: 'extraText', epicAction: 'extraText' };

function applyPatches(card: CardData, p: Patches): void {
  const fields = card as unknown as Record<string, unknown>;
  for (const source of Object.values(p.fieldPatchSources)) {
    for (const [field, value] of Object.entries(source[card.id]?.fields ?? {})) {
      fields[field === 'epicAction' ? field : FIELD_NAMES[field] ?? field] = value;
    }
  }
  const stats = p.upgradeStats[card.id];
  if (stats) {
    if (card.type === 'upgrade') [card.power, card.hp] = stats;
    else card.upgrade = stats;
  }
  for (const field of p.uniqueSymbol[card.id] ?? []) {
    const key = FIELD_NAMES[field] ?? field, text = fields[key];
    if (typeof text === 'string') fields[key] = text.replace(/Cunning(?: \((?:non-)?unique\))?/, 'unique');
  }
}

// ---------- build ----------
const names = (list?: Named[]) => (list ?? []).map((x) => straight(x.name).toLowerCase());
const image = (media?: Media) => media?.sizes?.w400?.url ?? media?.url ?? null;

function buildCard(c: ApiCard, patches?: Patches): CardData {
  const subtitle = straight(c.subtitle ?? '');
  const title = straight(patches?.nameCorrections[internalName(c.title, subtitle)]?.title ?? c.title);
  const type = c.types[0]?.slug;
  const leader = type === 'leader';
  const card: CardData = {
    id: internalName(title, subtitle),
    title, subtitle, type,
    cost: (leader ? c.reverse?.cost : c.cost) ?? null,
    power: type === 'event' || type === 'base' ? null : c.power,
    hp: type === 'event' ? null : c.hp,
    unique: c.unique === true,
    arena: names(c.arenas)[0] as CardData['arena'] ?? null,
    aspects: names(c.aspects) as CardData['aspects'],
    traits: names(c.traits),
    keywords: names(c.keywords),
    text: plainText(c.abilityText_html),
    backText: leader ? plainText(c.reverse?.abilityText_html) : '',
    extraText: plainText(c.auxiliaryText_html),
    printings: [],
  };
  if (type === 'upgrade' && !patches) card.power = card.hp = null; // the API says 0/0 for every upgrade
  if (patches) applyPatches(card, patches);
  return card;
}

/** Cubes store cards by id, so a card whose id is gone would drop out of them. That should be noticed, not silent. */
function reportLostCards(cards: CardData[]): void {
  const ids = new Set(cards.map((c) => c.id));
  const lost = oldSets.flatMap((s) => s.cards).filter((c) => !ids.has(c.id)).map((c) => c.id);
  if (lost.length) console.warn(`Warning: ${lost.length} cards from the old list are gone or renamed, and will be missing from cubes that use them:\n  ${lost.join('\n  ')}`);
}

async function main() {
  console.log('Downloading cards...');
  const printings = (await Promise.all(PRINTING_TYPES.map(getPrintings))).flat();
  const forceteki = loadForceteki();

  const setInfo = new Map<string, { code: string; name: string; date: string }>();
  for (const { set } of printings) setInfo.set(set.code, { code: set.code, name: set.name, date: set.releaseDate?.slice(0, 10) ?? '9999' });
  const dateOf = (p: ApiPrinting) => setInfo.get(p.set.code)!.date;

  const cards = new Map<string, CardData>();
  printings.sort((a, b) => dateOf(a).localeCompare(dateOf(b)) || a.cardNumber - b.cardNumber);
  for (const p of printings) {
    const built = buildCard(p.card, forceteki?.patches);
    if (!cards.has(built.id)) cards.set(built.id, built);
    const list = cards.get(built.id)!.printings;
    if (list.some((x) => x.set === p.set.code && x.number === p.cardNumber)) continue;
    list.push({ set: p.set.code, number: p.cardNumber, rarity: p.rarity.slug, img: image(p.cardImage), back: image(p.reverse?.cardImage) ?? undefined });
  }

  // A card goes in the file of the set it was first printed in. Its later printings are listed with it.
  const sets: CardSet[] = [...setInfo.values()].sort((a, b) => a.date.localeCompare(b.date)).map(({ code, name, date }) => ({
    code, name,
    released: date === '9999' ? null : date,
    cards: [...cards.values()].filter((c) => c.printings[0].set === code),
  }));
  reportLostCards([...cards.values()]);
  writeCardFiles(sets, new Date().toISOString().slice(0, 10));
  console.log(`${cards.size} cards from ${sets.length} sets written to ${DATA_DIR}${forceteki ? `, with corrections from ${forceteki.dir}` : ''}`);
}

if (import.meta.main) await main();
