// Packaged cards: a leader can come with cards of its own. They are not in the packs, and do not count in the total.
// This only reads them. The changes a person can make to them are in cube.ts, with all the others.
import type { Card, CountedCard, Cube } from '../types.ts';
import { byId, cards, cardsOf, withPrinting } from './cards.ts';
import { phraseOf, searchable, without } from './text.ts';

/** The cards that come with a leader, whether or not packaged cards are switched on. */
export function packageOf(cube: Cube, leaderId: string): CountedCard[] {
  return Object.entries(cube.modifications.packages[leaderId] ?? {}).flatMap(([id, count]) => {
    const card = byId.get(id);
    return card
      ? [{ card: withPrinting(card, cube.printings[id]), count: cube.singleton ? 1 : count }]
      : [];
  });
}

/** Each leader that comes with cards, by name, and those cards. There are none while packaged cards are switched off. */
export function packagesIn(cube: Cube): { leader: Card; lines: CountedCard[] }[] {
  const { packagedCards, packages } = cube.modifications;
  return cardsOf(packagedCards ? Object.keys(packages) : [])
    .map((leader) => ({ leader, lines: packageOf(cube, leader.id) }))
    .filter(({ lines }) => lines.length)
    .sort((a, b) => a.leader.name.localeCompare(b.leader.name));
}

/** The ids of all cards that are packaged with a leader, even while that is switched off. */
export const storedPackageIds = (cube: Cube): string[] =>
  Object.values(cube.modifications.packages).flatMap((own) => Object.keys(own));
/** The ids of all cards that come with a leader. */
export const packagedIds = (cube: Cube): Set<string> =>
  new Set(cube.modifications.packagedCards ? storedPackageIds(cube) : []);

/** The packaged cards that cannot be in the packs as well, because a singleton cube has only one of each. */
export const onlyPackagedIds = (cube: Cube): Set<string> =>
  cube.singleton ? packagedIds(cube) : new Set();

/** Takes packaged cards out of the packs, if the cube can only have one of each. */
export function keepApart(cube: Cube): Cube {
  const packaged = onlyPackagedIds(cube);
  if (!packaged.size) {
    return cube;
  }
  return {
    ...cube,
    cards: cube.cards.filter((id) => !packaged.has(id)),
    copies: without(cube.copies, [...packaged]),
    out: without(cube.out, [...packaged]),
  };
}

/** The cards that have this text and could still be packaged with a leader. Those with the text in their name go first. */
export function cardsToPackage(cube: Cube, leaderId: string, text: string): Card[] {
  const phrase = phraseOf(text);
  const has = new Set(packageOf(cube, leaderId).map(({ card }) => card.id));
  const found = cards.filter(
    (card) => card.type !== 'leader' && !has.has(card.id) && card.search.includes(phrase),
  );
  const { inName = [], elsewhere = [] } = Object.groupBy(found, (card) =>
    searchable(card.name).includes(phrase) ? 'inName' : 'elsewhere',
  );
  return [...inName, ...elsewhere];
}

/** Tells that taking a leader out of the cube takes its cards along, or nothing if none come with it. */
export function lostPackageMessage(cube: Cube, card: Card): string | undefined {
  const isInCube = cube.cards.includes(card.id);
  const has = packagesIn(cube).some(({ leader }) => leader.id === card.id);
  return isInCube && has ? `Took out ${card.title} and the cards packaged with it` : undefined;
}
