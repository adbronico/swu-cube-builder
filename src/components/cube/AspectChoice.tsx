import { MAIN, SIDE } from '../../logic/cards.ts';
import { cap } from '../../logic/text.ts';
import { toggleAspect, toggleSide } from '../../state/store.ts';
import { Dot } from '../shared/Dot.tsx';
import { Toggle } from '../shared/Toggle.tsx';
import { useCubeCards } from './useCubeCards.ts';

/** The alignment and primary aspects the cube uses. */
export function AspectChoice() {
  const { cube, sides } = useCubeCards();
  return <>
    <h2>Alignment</h2>
    <div className="chips" role="group" aria-label="Cube alignment">
      {SIDE.map((side) => <Toggle key={side} on={sides.includes(side)} onClick={() => toggleSide(side)}><Dot aspect={side} />{cap(side)}</Toggle>)}
    </div>
    <h2>Aspects</h2>
    <div className="chips" role="group" aria-label="Aspects in this cube">
      {MAIN.map((a) => <Toggle key={a} on={cube.aspects.includes(a)} onClick={() => toggleAspect(a)}><Dot aspect={a} />{cap(a)}</Toggle>)}
    </div>
  </>;
}
