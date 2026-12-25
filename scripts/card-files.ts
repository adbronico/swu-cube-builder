// Writes the card list as one JSON file per set, and data/index.ts, which brings them together.
import fs from 'node:fs';
import path from 'node:path';
import type { CardSet } from '../src/types.ts';

export const DATA_DIR = path.join(path.dirname(import.meta.dirname), 'data');

const fileName = (set: CardSet) => `${set.code.toLowerCase()}.json`;

/** One card per line, so that a change to a card shows up as that card. */
function setFile({ cards, ...set }: CardSet): string {
  const head = Object.entries(set).map(
    ([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)},`,
  );
  return [
    '{',
    ...head,
    '  "cards": [',
    cards.map((card) => `    ${JSON.stringify(card)}`).join(',\n'),
    '  ]',
    '}',
    '',
  ].join('\n');
}

function indexFile(sets: CardSet[], updated: string): string {
  const name = (set: CardSet) => set.code.toLowerCase();
  return `// Written by scripts/update-cards.ts. Do not edit.
import type { CardSet } from '../src/types.ts';
${sets.map((set) => `import ${name(set)} from './${fileName(set)}' with { type: 'json' };`).join('\n')}

export const updated = '${updated}';
/** Every set, oldest first. */
export const cardSets: CardSet[] = [${sets.map(name).join(', ')}];
`;
}

export function writeCardFiles(sets: CardSet[], updated: string, dir = DATA_DIR): void {
  for (const { code } of sets) {
    if (!/^[A-Z][A-Z0-9]*$/.test(code)) {
      throw new Error(`Unexpected set code: ${code}`);
    }
  }
  const files = new Map([
    ...sets.map((set): [string, string] => [fileName(set), setFile(set)]),
    ['index.ts', indexFile(sets, updated)],
  ]);
  // Everything is written before anything is replaced, so that a crash never leaves half a file.
  for (const [name, text] of files) {
    fs.writeFileSync(path.join(dir, `${name}.tmp`), text);
  }
  for (const name of files.keys()) {
    fs.renameSync(path.join(dir, `${name}.tmp`), path.join(dir, name));
  }

  // Remove the files of sets that are gone.
  for (const name of fs.readdirSync(dir)) {
    if (name.endsWith('.json') && !files.has(name)) {
      fs.rmSync(path.join(dir, name));
    }
  }
}
