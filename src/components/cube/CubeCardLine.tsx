import type { MouseEvent } from 'react';
import type { Card } from '../../types.ts';
import { Dot } from '../shared/Dot.tsx';

interface Props {
  card: Card;
  count: number;
  /** Called with where the line is on the screen. */
  onHover: (top: number) => void;
  onClick: () => void;
}

/** A line in the list of the cube's cards. */
export function CubeCardLine({ card, count, onHover, onClick }: Props) {
  const aspects = [...new Set(card.aspects)]; // some cards need the same aspect twice
  const onMouseEnter = (event: MouseEvent) => {
    onHover(event.currentTarget.getBoundingClientRect().top);
  };

  return (
    <button
      className="line"
      aria-label={
        count > 1 ? `Details for ${card.name}, ${count} copies` : `Details for ${card.name}`
      }
      onClick={onClick}
      onMouseEnter={onMouseEnter}
    >
      <span className="cost">{card.type === 'base' ? '' : card.cost}</span>
      <span className="pips">
        {aspects.map((aspect) => (
          <Dot key={aspect} aspect={aspect} />
        ))}
      </span>
      <span className="name">{card.name}</span>
      {count > 1 && <span className="count">×{count}</span>}
    </button>
  );
}
