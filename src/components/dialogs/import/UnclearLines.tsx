import { cards } from '../../../logic/cards.ts';
import type { Unclear } from '../../../logic/read-list.ts';
import { UnclearLine } from './UnclearLine.tsx';

const NAMES_ID = 'cardNames';

interface Props {
  lines: Unclear[];
  /** The id of the card for each line, or null for one to leave out. */
  picks: (string | null)[];
  onPick: (index: number, id: string | null) => void;
}

/** The lines of a list that need a look. The ones without a card come first. */
export function UnclearLines({ lines, picks, onPick }: Props) {
  // Sorted by the first guess and not by the choice, so that no line moves while the person works on it.
  const order = lines.map((_, index) => index).sort((a, b) => rankOf(lines[a]) - rankOf(lines[b]));
  return (
    <>
      <h4>Which cards are these?</h4>
      <p className="hint">Close matches are filled in already. Change any that are wrong.</p>
      <div className="unclear-lines">
        {order.map((index) => (
          <UnclearLine
            key={index}
            line={lines[index]}
            namesId={NAMES_ID}
            picked={picks[index]}
            onPick={(id) => onPick(index, id)}
          />
        ))}
      </div>
      <datalist id={NAMES_ID}>
        {cards.map((card) => (
          <option key={card.id} value={card.name} />
        ))}
      </datalist>
    </>
  );
}

const rankOf = ({ isLikely }: Unclear) => (isLikely ? 1 : 0);
