import type { CardList } from '../../logic/card-list.ts';
import { addCards, isOut, isUndecided, printingsOf } from '../../logic/cube.ts';
import { onlyPackagedIds } from '../../logic/packages.ts';
import { plural } from '../../logic/text.ts';
import { editCube } from '../../state/store.ts';

/** Adds every card in the list to the cube, except the ones that were ruled out or can only come with a leader. */
export function AddAllButton({ list }: { list: CardList }) {
  const { cube } = list.source;
  const packaged = onlyPackagedIds(cube);
  const allowed = list.shown.filter((card) => !isOut(cube, card.id) && !packaged.has(card.id));
  const isMissing = isUndecided(cube);
  const missing = allowed.filter((card) => isMissing(card.id));

  const addAll = () => {
    const ids = missing.map((card) => card.id);
    editCube(
      (current) => addCards(current, ids, printingsOf(missing)),
      `Added ${plural(missing.length, 'card')}`,
    );
  };

  return (
    <button id="addAll" disabled={!missing.length} onClick={addAll}>
      Add all {allowed.length}
    </button>
  );
}
