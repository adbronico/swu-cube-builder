import type { MouseEvent } from 'react';
import { cycleCard } from '../../logic/cube.ts';
import { openDialog } from '../../state/dialog.ts';
import { editCube } from '../../state/store.ts';
import type { Card } from '../../types.ts';
import { CardImage } from '../shared/CardImage.tsx';
import { Copies } from '../shared/Copies.tsx';

/** In the cube, ruled out, or undecided. These are also class names in style.css. */
export type TileState = 'in' | 'cut' | '';

interface Props {
  card: Card;
  state: TileState;
  /** Whether to show a leader's deployed side next to its front. */
  bothSides: boolean;
  /** How many the cube has, or null if there can only be one. */
  copies: number | null;
}

/** A card in the list. Clicking it adds it to the cube, then rules it out, then undoes that. */
export function Tile({ card, state, bothSides, copies }: Props) {
  const tileClass = ['tile', bothSides && 'both', state].filter(Boolean).join(' ');
  const pickClass = card.kind === 'main' ? 'pick' : 'pick land';
  const label = state === 'cut' ? `${card.name}, ruled out` : card.name;

  const pick = () => editCube((cube) => cycleCard(cube, card));
  const showDetails = () => openDialog({ kind: 'details', card });
  const showDetailsInstead = (event: MouseEvent) => {
    event.preventDefault(); // instead of the browser's own menu
    showDetails();
  };

  return (
    <div className={tileClass} onContextMenu={showDetailsInstead}>
      <button className={pickClass} aria-pressed={state === 'in'} aria-label={label} onClick={pick}>
        <CardImage card={card} />
        {bothSides && <CardImage card={card} back />}
      </button>
      <button className="info" aria-label={`Details for ${card.name}`} onClick={showDetails}>
        i
      </button>
      {state === 'in' && copies !== null && <Copies card={card} count={copies} />}
    </div>
  );
}
