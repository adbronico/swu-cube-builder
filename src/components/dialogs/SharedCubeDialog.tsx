import { deckOf } from '../../logic/cube.ts';
import { plural } from '../../logic/text.ts';
import { closeDialog } from '../../state/dialog.ts';
import { addCube } from '../../state/store.ts';
import type { Cube } from '../../types.ts';

/** Offers to add the cube from a share link. */
export function SharedCubeDialog({ cube, missed, onAdded }: { cube: Cube; missed: number; onAdded: () => void }) {
  const add = () => { closeDialog(); addCube(cube, `Added ${cube.name}`); onAdded(); };
  return <>
    <h3>{cube.name}</h3>
    {cube.description && <p className="description">{cube.description}</p>}
    <div>
      Someone shared this cube of {plural(deckOf(cube).length, 'card')} with you.{missed > 0 && ` ${missed} more ${missed === 1 ? 'is' : 'are'} not in this card list.`}<br />
      <span className="dim">Adding it makes your own copy. Your other cubes stay as they are.</span>
    </div>
    <div className="end"><button onClick={closeDialog}>Not now</button><button onClick={add}>Add a copy</button></div>
  </>;
}
