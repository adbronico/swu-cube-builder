import type { CardList } from '../../logic/card-list.ts';
import { addCards, isOut } from '../../logic/cube.ts';
import { plural } from '../../logic/text.ts';
import { editCube } from '../../state/store.ts';

/** Adds every card in the list to the cube, except the ones that were ruled out. */
export function AddAllButton({ list }: { list: CardList }) {
  const { cube } = list.source;
  const chosen = new Set(cube.cards);
  const allowed = list.shown.map((card) => card.id).filter((id) => !isOut(cube, id));
  const missing = allowed.filter((id) => !chosen.has(id));

  const addAll = () => {
    editCube((current) => addCards(current, missing), `Added ${plural(missing.length, 'card')}`);
  };

  return (
    <button id="addAll" disabled={!missing.length} onClick={addAll}>
      Add all {allowed.length}
    </button>
  );
}
