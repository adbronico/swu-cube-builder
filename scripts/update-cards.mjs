// Downloads every Star Wars: Unlimited card from the official card database and writes data/cards.js.
//
//   node scripts/update-cards.mjs [path-to-forceteki]
//
// If a Forceteki checkout is found (at that path, in FORCETEKI_DIR, or next to this project), its data corrections are
// applied too. Nothing in the checkout is changed. Without one, the official data is used as it is.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const API = 'https://back.starwarsunlimited.com/api/card-database/cards';
const PRINTING_TYPES = ['6abba2785c798b153098e0d9', '6abba2795c798b153098e0db']; // Original, Reprint (variant art is skipped)
const GROUPS = ['leaders', 'bases', 'other'];
const PAGE_SIZE = 300;
const PROJECT = path.dirname(import.meta.dirname);
const OUT_FILE = path.join(PROJECT, 'data', 'cards.js');

// ---------- download ----------
async function getPage(type, page) {
  const url = `${API}?locale=en&limit=${PAGE_SIZE}&page=${page}&filters[printingType]=${type}`;
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      if (attempt === 3) throw new Error(`Card download failed (${e.message}): ${url}`);
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
}

async function getPrintings(type) {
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
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const straight = (s) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');

export function plainText(html) {
  if (!html) return '';
  return straight(html
    .replace(/<i\b[^>]*data-icon="([^"]*)"[^>]*>.*?<\/i>/g, (_, icon) => {
      const cost = /^cost_(\d+)$/.exec(icon);
      return ` ${cost ? `${cost[1]} resource${cost[1] === '1' ? '' : 's'}` : icon[0].toUpperCase() + icon.slice(1)} `;
    })
    .replace(/<br\s*\/?>|<\/(p|li|h\d)>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#x?[\da-f]+|\w+);/gi, (all, n) => (n[0] !== '#'
      ? ENTITIES[n.toLowerCase()] ?? all
      : String.fromCodePoint(/^#x/i.test(n) ? parseInt(n.slice(2), 16) : Number(n.slice(1))))))
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').replace(/([[(]) /g, '$1').replace(/ ([\]),.:;])/g, '$1').trim())
    .filter(Boolean)
    .join('\n');
}

// Same key Forceteki uses to identify a card across its printings.
export const internalName = (title, subtitle) => (title + (subtitle ? `#${subtitle}` : ''))
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\w\s#]|_/g, '').replace(/\s/g, '-');

// ---------- Forceteki (optional) ----------
function loadForceteki() {
  const candidates = [process.argv[2], process.env.FORCETEKI_DIR, path.join(PROJECT, '..', 'forceteki')].filter(Boolean);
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
    console.warn(`Could not read Forceteki's corrections (${e.message.split('\n')[0]}): using the official data as it is.`);
    return null;
  }
}

function applyPatches(card, p) {
  for (const source of Object.values(p.fieldPatchSources)) {
    for (const [field, value] of Object.entries(source[card.id]?.fields ?? {})) {
      const key = { deployBox: 'backText', pilotText: 'extraText' }[field] ?? field;
      card[key] = value;
    }
  }
  const stats = p.upgradeStats[card.id];
  if (stats) {
    if (card.type === 'upgrade') [card.power, card.hp] = stats;
    else card.upgrade = stats;
  }
  for (const field of p.uniqueSymbol[card.id] ?? []) {
    const key = { deployBox: 'backText', pilotText: 'extraText', epicAction: 'extraText' }[field] ?? field;
    card[key] = card[key]?.replace(/Cunning(?: \((?:non-)?unique\))?/, 'unique');
  }
}

// ---------- build ----------
const names = (list) => (list ?? []).map((x) => straight(x.name).toLowerCase());
const image = (media) => media?.sizes?.w400?.url ?? media?.url ?? null;

function buildCard(c, patches) {
  const subtitle = straight(c.subtitle ?? '');
  const title = straight(patches?.nameCorrections[internalName(c.title, subtitle)]?.title ?? c.title);
  const type = c.types[0]?.slug;
  const leader = type === 'leader';
  const card = {
    id: internalName(title, subtitle),
    title, subtitle, type,
    cost: (leader ? c.reverse?.cost : c.cost) ?? null,
    power: type === 'event' || type === 'base' ? null : c.power,
    hp: type === 'event' ? null : c.hp,
    unique: c.unique === true,
    arena: names(c.arenas)[0] ?? null,
    aspects: names(c.aspects),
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
async function reportLostCards(cards) {
  if (!fs.existsSync(OUT_FILE)) return;
  const { default: old } = await import(pathToFileURL(OUT_FILE));
  const ids = new Set(cards.map((c) => c.id));
  const lost = old.cards.filter((c) => !ids.has(c.id)).map((c) => c.id);
  if (lost.length) console.warn(`Warning: ${lost.length} cards from the old list are gone or renamed, and will be missing from cubes that use them:\n  ${lost.join('\n  ')}`);
}

async function main() {
  console.log('Downloading cards...');
  const printings = (await Promise.all(PRINTING_TYPES.map(getPrintings))).flat();
  const forceteki = loadForceteki();

  const setInfo = new Map();
  for (const { set } of printings) setInfo.set(set.code, { code: set.code, name: set.name, date: set.releaseDate?.slice(0, 10) ?? '9999' });
  const byRelease = (a, b) => setInfo.get(a.set).date.localeCompare(setInfo.get(b.set).date) || a.number - b.number;

  const cards = new Map();
  printings.sort((a, b) => byRelease({ set: a.set.code, number: a.cardNumber }, { set: b.set.code, number: b.cardNumber }));
  for (const p of printings) {
    const built = buildCard(p.card, forceteki?.patches);
    if (!cards.has(built.id)) cards.set(built.id, built);
    const list = cards.get(built.id).printings;
    if (list.some((x) => x.set === p.set.code && x.number === p.cardNumber)) continue;
    list.push({ set: p.set.code, number: p.cardNumber, rarity: p.rarity?.slug ?? null, img: image(p.cardImage), back: image(p.reverse?.cardImage) ?? undefined });
  }

  const data = {
    updated: new Date().toISOString().slice(0, 10),
    sets: [...setInfo.values()].sort((a, b) => a.date.localeCompare(b.date)).map(({ code, name, date }) => ({ code, name, released: date === '9999' ? null : date })),
    cards: [...cards.values()],
  };
  await reportLostCards(data.cards);
  fs.writeFileSync(`${OUT_FILE}.tmp`, `export default ${JSON.stringify(data)};\n`);
  fs.renameSync(`${OUT_FILE}.tmp`, OUT_FILE); // so a crash never leaves half a file
  console.log(`${data.cards.length} cards from ${data.sets.length} sets written to data/cards.js${forceteki ? `, with corrections from ${forceteki.dir}` : ''}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
