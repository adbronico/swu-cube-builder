import { deckOf } from '../../logic/cube.ts';
import { plural } from '../../logic/text.ts';
import { closeDialog } from '../../state/dialog.ts';
import { addCube } from '../../state/store.ts';
import type { Cube } from '../../types.ts';
import { DialogActions } from './DialogActions.tsx';
import { DialogTitle } from './DialogTitle.tsx';

interface Props {
  cube: Cube;
  /** How many cards in the link are not in this page's card list. */
  missed: number;
  onAdded: () => void;
}

/** Offers to add the cube from a share link. */
export function SharedCubeDialog({ cube, missed, onAdded }: Props) {
  const add = () => {
    closeDialog();
    addCube(cube, `Added ${cube.name}`);
    onAdded();
  };

  return (
    <>
      <DialogTitle>{cube.name}</DialogTitle>
      {cube.description && <p className="description">{cube.description}</p>}
      <div>
        Someone shared this cube of {plural(deckOf(cube).length, 'card')} with you.
        {missed > 0 && ` ${missed} more ${missed === 1 ? 'is' : 'are'} not in this card list.`}
        <br />
        <span className="dim">
          Adding it makes your own copy. Your other cubes stay as they are.
        </span>
      </div>
      <DialogActions>
        <button onClick={closeDialog}>Not now</button>
        <button onClick={add}>Add a copy</button>
      </DialogActions>
    </>
  );
}
