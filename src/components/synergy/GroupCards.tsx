import { cardsOf } from '../../logic/cards.ts';
import { likelyKeyCards, withKeyCards, type SynergyGroup } from '../../logic/synergy.ts';
import { cap, plural } from '../../logic/text.ts';
import { editGroup } from '../../state/synergy-draft.ts';
import { GroupGrid } from './GroupGrid.tsx';

interface Props {
  item: SynergyGroup;
  /** The trait that cards were last looked for by. It helps to find the key cards. */
  trait: string;
}

/** The cards in a group, where its key cards are marked. */
export function GroupCards({ item, trait }: Props) {
  const likely = trait ? likelyKeyCards(item, trait) : [];
  const markLikely = () => editGroup(item.id, (old) => withKeyCards(old, likely));

  return (
    <>
      <p className="dim">
        {plural(item.keyCards.length, 'key card')}. The star marks the cards that make this group
        worth playing. Press a card to take it out.
      </p>
      {likely.length > 0 && (
        <button onClick={markLikely}>
          Mark {plural(likely.length, 'card')} that mention {cap(trait)} as key cards
        </button>
      )}
      <GroupGrid item={item} list={cardsOf(item.cards)} />
    </>
  );
}
