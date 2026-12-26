import { useState } from 'react';
import { cards } from '../../logic/cards.ts';
import { finder } from '../../logic/filters.ts';
import { cardsForTrait, synergyTraits, type SynergyGroup } from '../../logic/synergy.ts';
import { cap } from '../../logic/text.ts';
import type { Card } from '../../types.ts';
import { Checkbox } from '../shared/Checkbox.tsx';
import { SearchBox } from '../shared/SearchBox.tsx';
import { AddAll } from './AddAll.tsx';
import { BrowseCards } from './BrowseCards.tsx';
import { GroupGrid } from './GroupGrid.tsx';
import { OtherCards } from './OtherCards.tsx';
import { TraitSelect } from './TraitSelect.tsx';

interface Props {
  item: SynergyGroup;
  trait: string;
  setTrait: (trait: string) => void;
}

/** Finds cards by trait or words. The cards that mention a trait come first, because they are what a group is for. */
export function FindCards({ item, trait, setTrait }: Props) {
  const [traits] = useState(synergyTraits); // worked out once, because it searches every card
  const [text, setText] = useState('');
  const [onlyMissing, setOnlyMissing] = useState(false);

  const hasWords = finder(text);
  const isShown = (card: Card) => hasWords(card) && !(onlyMissing && item.cards.includes(card.id));
  const hasText = text.trim() !== '';
  const { mentioning, others } = cardsForTrait(trait);
  const found = mentioning.filter(isShown);

  return (
    <>
      <div className="synergy-search">
        <p className="dim">(cards that mention the trait / cards that have it)</p>
        {/* One trait at a time: picking one in either menu replaces the other. */}
        <div className="trait-menus">
          <TraitSelect
            title="Traits cards mention"
            traits={traits.mentioned}
            value={trait}
            onChange={setTrait}
          />
          <TraitSelect
            title="Other traits"
            traits={traits.others}
            value={trait}
            onChange={setTrait}
          />
        </div>
        <SearchBox text={text} onSearch={setText} />
        <Checkbox checked={onlyMissing} onChange={setOnlyMissing}>
          Hide cards that are in the group already
        </Checkbox>
      </div>
      {!trait && !hasText && (
        <p className="dim">Choose a trait, or search for words, to find cards for this group.</p>
      )}
      {!trait && hasText && (
        <section className="shared-group">
          <h2>Found</h2>
          <BrowseCards item={item} list={cards.filter(isShown)} text={text} canAddAll />
        </section>
      )}
      {trait && (
        <>
          <section className="shared-group">
            <h2 className="group">
              <span>Mention {cap(trait)} in their text</span>
              <span>{found.length}</span>
            </h2>
            {found.length > 0 ? (
              <>
                <AddAll item={item} list={found} />
                <GroupGrid item={item} list={found} />
              </>
            ) : (
              <p className="dim">No cards to show.</p>
            )}
          </section>
          <OtherCards
            key={trait}
            item={item}
            trait={trait}
            list={others.filter(isShown)}
            text={text}
          />
        </>
      )}
    </>
  );
}
