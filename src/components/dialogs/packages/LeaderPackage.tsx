import { useState } from 'react';
import { withPackaged } from '../../../logic/cube.ts';
import { MAX_PACKAGED } from '../../../logic/merge.ts';
import { cardsToPackage, packageOf } from '../../../logic/packages.ts';
import { editCube } from '../../../state/store.ts';
import type { Card, Cube } from '../../../types.ts';
import { CardImage } from '../../shared/CardImage.tsx';
import { SearchBox } from '../../shared/SearchBox.tsx';
import { PackageLine } from './PackageLine.tsx';

const MAX_FOUND = 6;

/** The cards that come with a leader, and a search with pictures to add more. */
export function LeaderPackage({ cube, leader }: { cube: Cube; leader: Card }) {
  const [text, setText] = useState('');
  const lines = packageOf(cube, leader.id);
  const isFull = lines.length >= MAX_PACKAGED;
  const found = cardsToPackage(cube, leader.id, text);

  const add = (card: Card) => {
    editCube((current) => withPackaged(current, leader.id, card, 1));
    setText('');
  };

  return (
    <section className="package">
      <h4>Comes with this leader</h4>
      {lines.length > 0 ? (
        <ul>
          {lines.map(({ card, count }) => (
            <PackageLine
              key={card.id}
              leader={leader}
              card={card}
              count={count}
              singleton={cube.singleton}
            />
          ))}
        </ul>
      ) : (
        <p className="dim">No cards yet.</p>
      )}
      {isFull ? (
        <p className="dim">A leader can come with up to {MAX_PACKAGED} different cards.</p>
      ) : (
        <SearchBox text={text} onSearch={setText} label="Search a card to add" />
      )}
      {!isFull && text.trim() && (
        <ul aria-label="Found" className="found">
          {found.slice(0, MAX_FOUND).map((card) => (
            <li key={card.id}>
              <button type="button" onClick={() => add(card)}>
                <CardImage card={card} />
                <span>{card.name}</span>
                {cube.singleton && cube.cards.includes(card.id) && (
                  <span className="dim">(leaves the packs)</span>
                )}
              </button>
            </li>
          ))}
          {!found.length && <li className="dim note">No cards found.</li>}
          {found.length > MAX_FOUND && (
            <li className="dim note">
              {found.length - MAX_FOUND} more. Type more to narrow it down.
            </li>
          )}
        </ul>
      )}
    </section>
  );
}
