import type { CardList } from '../../logic/card-list.ts';
import { addCards, isOut, printingsOf } from '../../logic/cube.ts';
import { plural } from '../../logic/text.ts';
import { editCube } from '../../state/store.ts';

/** Adds every card in the list to the cube, except the ones that were ruled out. */
export function AddAllButton({ list }: { list: CardList }) {
  const { cube } = list.source;
  const chosen = new Set(cube.cards);
  const allowed = list.shown.filter((card) => !isOut(cube, card.id));
  const missing = allowed.filter((card) => !chosen.has(card.id));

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
