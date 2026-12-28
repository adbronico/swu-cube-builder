import { deckGoals } from '../../logic/cube.ts';
import { LEADERS_DEALT, seatsFor } from '../../logic/targets.ts';
import { plural } from '../../logic/text.ts';
import type { Cube } from '../../types.ts';

interface Props {
  cube: Cube;
  leaders: number;
  packCards: number;
}

/** How many packs the cards fill, and how many players can draft with them. */
export function Seats({ cube, leaders, packCards }: Props) {
  const { packs, size } = cube.draft;
  const allPacks = Math.floor(deckGoals(cube).main / size);
  const { filledPacks, players } = seatsFor(cube.draft, leaders, packCards);

  return (
    <p className="dim">
      {filledPacks} of {allPacks} packs of {size} filled.
      <br />
      Enough for {plural(players, 'player')}: each drafts {LEADERS_DEALT} leaders first, and then{' '}
      {plural(packs, 'pack')}.
    </p>
  );
}
