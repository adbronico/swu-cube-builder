import { useState } from 'react';
import { TRAITS, cards } from '../../logic/cards.ts';
import { finder } from '../../logic/filters.ts';
import { cardsForTrait, withCards, type SynergyGroup } from '../../logic/synergy.ts';
import { cap, plural } from '../../logic/text.ts';
import { editGroup } from '../../state/synergy-draft.ts';
import type { Card } from '../../types.ts';
import { WordSelect } from '../filters/WordSelect.tsx';
import { Checkbox } from '../shared/Checkbox.tsx';
import { SearchBox } from '../shared/SearchBox.tsx';
import { GroupGrid } from './GroupGrid.tsx';

interface Props {
  item: SynergyGroup;
  trait: string;
  setTrait: (trait: string) => void;
}

/** Finds cards by trait or words, to add one at a time or all at once. */
export function FindCards({ item, trait, setTrait }: Props) {
  const [text, setText] = useState('');
  const [onlyMissing, setOnlyMissing] = useState(false);

  const isMissing = (card: Card) => !item.cards.includes(card.id);
  const hasWords = finder(text);
  const isShown = (card: Card) => hasWords(card) && (!onlyMissing || isMissing(card));
  const { having, mentioning } = cardsForTrait(trait);
  const results = trait
    ? [
        { title: `Have the trait ${cap(trait)}`, found: having.filter(isShown) },
        { title: `Mention ${cap(trait)} in their text`, found: mentioning.filter(isShown) },
      ]
    : [{ title: 'Found', found: text.trim() ? cards.filter(isShown) : [] }];
  const isSearching = trait !== '' || text.trim() !== '';

  const addAll = (found: Card[]) =>
    editGroup(item.id, (old) =>
      withCards(
        old,
        found.map((card) => card.id),
      ),
    );

  return (
    <>
      <div className="synergy-search">
        <WordSelect title="Trait" words={TRAITS} value={trait} onChange={setTrait} />
        <SearchBox text={text} onSearch={setText} />
        <Checkbox checked={onlyMissing} onChange={setOnlyMissing}>
          Hide cards that are in the group already
        </Checkbox>
      </div>
      {!isSearching && (
        <p className="dim">Choose a trait, or search for words, to find cards for this group.</p>
      )}
      {isSearching &&
        results.map(({ title, found }) => {
          const missing = found.filter(isMissing);
          return (
            <section key={title} className="shared-group">
              <h2 className="group">
                <span>{title}</span>
                <span>{found.length}</span>
              </h2>
              <button disabled={!missing.length} onClick={() => addAll(missing)}>
                {missing.length ? `Add all ${plural(missing.length, 'card')}` : 'Nothing to add'}
              </button>
              <GroupGrid item={item} list={found} />
            </section>
          );
        })}
    </>
  );
}
