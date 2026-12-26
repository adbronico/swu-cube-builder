import { withCards, type SynergyGroup } from '../../logic/synergy.ts';
import { plural } from '../../logic/text.ts';
import { editGroup } from '../../state/synergy-draft.ts';
import type { Card } from '../../types.ts';

/** A button that puts all of these cards in the group. */
export function AddAll({ item, list }: { item: SynergyGroup; list: Card[] }) {
  const missing = list.map((card) => card.id).filter((id) => !item.cards.includes(id));
  const addAll = () => editGroup(item.id, (old) => withCards(old, missing));

  return (
    <button disabled={!missing.length} onClick={addAll}>
      {missing.length ? `Add all ${plural(missing.length, 'card')}` : 'Nothing to add'}
    </button>
  );
}
