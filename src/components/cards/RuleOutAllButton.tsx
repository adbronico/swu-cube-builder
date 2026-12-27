import type { CardList } from '../../logic/card-list.ts';
import { isUndecided, ruleOutUndecided, takenIds } from '../../logic/cube.ts';
import { plural } from '../../logic/text.ts';
import { editCube } from '../../state/store.ts';

/** Rules out every card in the list, except the ones that are in the cube or can only come with a leader. */
export function RuleOutAllButton({ list }: { list: CardList }) {
  const { cube } = list.source;
  const chosen = takenIds(cube);
  const allowed = list.shown.filter((card) => !chosen.has(card.id));
  const undecided = allowed.map((card) => card.id).filter(isUndecided(cube));

  const ruleOutAll = () =>
    editCube(
      (current) => ruleOutUndecided(current, undecided),
      `Ruled out ${plural(undecided.length, 'card')}`,
    );

  return (
    <button id="ruleOutAll" disabled={!undecided.length} onClick={ruleOutAll}>
      Rule out all {allowed.length}
    </button>
  );
}
