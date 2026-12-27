import { plural } from '../../logic/text.ts';
import type { Cube } from '../../types.ts';

/** Tells that cards left the packs because they come with a leader, or nothing if none did. */
export function movedOutMessage(before: Cube, after: Cube): string | undefined {
  const moved = before.cards.length - after.cards.length;
  return moved
    ? `Took ${plural(moved, 'card')} out of the packs, because leaders come with ${moved === 1 ? 'it' : 'them'}`
    : undefined;
}
