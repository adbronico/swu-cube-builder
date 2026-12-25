import { deckOf, isPackCard, sidesOf } from '../../logic/cube.ts';
import { cubeOf, useCubes } from '../../state/store.ts';

/** The open cube with its cards, for the parts of the cube panel. */
export function useCubeCards() {
  const state = useCubes();
  const cube = cubeOf(state);
  const all = deckOf(cube);
  return {
    cube,
    /** Every card, repeated for each copy of it. */
    all,
    source: { cube, removal: state.removal },
    sides: sidesOf(cube),
    main: all.filter((card) => card.kind === 'main'),
    /** The main deck cards, and the rare bases if they are drafted. */
    pack: all.filter((card) => isPackCard(cube, card)),
  };
}
