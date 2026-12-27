import type { MouseEvent } from 'react';
import { cycleCard } from '../../logic/cube.ts';
import { lostPackageMessage } from '../../logic/packages.ts';
import { openDialog } from '../../state/dialog.ts';
import { editCube, openedCube } from '../../state/store.ts';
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
  /** Whether it comes with a leader. */
  isPackaged: boolean;
  /** False if it can only come with a leader. Clicking it then shows its details, where that can be changed. */
  canPick: boolean;
}

/** A card in the list. Clicking it adds it to the cube, then rules it out, then undoes that. */
export function Tile({ card, state, bothSides, copies, isPackaged, canPick }: Props) {
  const tileClass = ['tile', bothSides && 'both', state].filter(Boolean).join(' ');
  const pickClass = card.kind === 'main' ? 'pick' : 'pick land';
  const label = [card.name, state === 'cut' && 'ruled out', isPackaged && 'comes with a leader']
    .filter(Boolean)
    .join(', ');

  const showDetails = () => openDialog({ kind: 'details', card });
  const pick = () => {
    if (canPick) {
      editCube((cube) => cycleCard(cube, card), lostPackageMessage(openedCube(), card));
    } else {
      showDetails();
    }
  };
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
      {isPackaged && <span className="packaged">With leader</span>}
      {state === 'in' && copies !== null && <Copies card={card} count={copies} />}
    </div>
  );
}
