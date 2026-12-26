import { useState } from 'react';
import { cards } from '../../../logic/cards.ts';
import type { Unclear } from '../../../logic/read-list.ts';

const NONE = '';
const ANOTHER = 'another';

interface Props {
  line: Unclear;
  /** The id of the list of card names to suggest while typing. */
  namesId: string;
  /** The id of the card it stands for, or null to leave it out. */
  picked: string | null;
  onPick: (id: string | null) => void;
}

/** A line that did not clearly name a card, and a choice of cards it may mean. */
export function UnclearLine({ line, namesId, picked, onPick }: Props) {
  const { text, count, suggestions } = line;
  const [isSearching, setIsSearching] = useState(false);
  const [name, setName] = useState('');

  const choose = (value: string) => {
    setIsSearching(value === ANOTHER);
    setName('');
    onPick(value === NONE || value === ANOTHER ? null : value);
  };
  const search = (next: string) => {
    setName(next);
    onPick(cards.find((card) => card.name.toLowerCase() === next.trim().toLowerCase())?.id ?? null);
  };

  return (
    <div className={picked ? 'unclear' : 'unclear open'}>
      <span>
        {count > 1 && `${count} × `}
        {text}
      </span>
      <select
        aria-label={`Card for ${text}`}
        value={isSearching ? ANOTHER : (picked ?? NONE)}
        onChange={(event) => choose(event.target.value)}
      >
        <option value={NONE}>Leave it out</option>
        {suggestions.map((card) => (
          <option key={card.id} value={card.id}>
            {card.name} ({card.type}
            {card.cost !== null && `, cost ${card.cost}`})
          </option>
        ))}
        <option value={ANOTHER}>Another card…</option>
      </select>
      {isSearching && (
        <input
          type="search"
          list={namesId}
          autoFocus
          placeholder="Type the card's name and pick it"
          aria-label={`Name of the card for ${text}`}
          value={name}
          onChange={(event) => search(event.target.value)}
        />
      )}
    </div>
  );
}
