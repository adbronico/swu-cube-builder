import type { MouseEvent } from 'react';
import { cycleCard } from '../../logic/cube.ts';
import { openDialog } from '../../state/dialog.ts';
import { editCube } from '../../state/store.ts';
import type { Card } from '../../types.ts';
import { CardImage } from './CardImage.tsx';
import { Copies } from './Copies.tsx';

interface Props { card: Card; state: 'in' | 'cut' | ''; bothSides: boolean; copies: number | null }

/** A card in the list. Clicking it adds it to the cube, then rules it out, then undoes that. Copies is null if there can only be one. */
export function Tile({ card, state, bothSides, copies }: Props) {
  const showDetails = () => openDialog({ kind: 'details', id: card.id });
  const onContextMenu = (e: MouseEvent) => { e.preventDefault(); showDetails(); };
  return <div className={`tile ${bothSides ? 'both' : ''} ${state}`} onContextMenu={onContextMenu}>
    <button className={`pick ${card.kind === 'main' ? '' : 'land'}`} aria-pressed={state === 'in'}
      aria-label={card.name + (state === 'cut' ? ', ruled out' : '')} onClick={() => editCube((cube) => cycleCard(cube, card.id))}>
      <CardImage card={card} />
      {bothSides && <CardImage card={card} back />}
    </button>
    <button className="info" aria-label={`Details for ${card.name}`} onClick={showDetails}>i</button>
    {state === 'in' && copies !== null && <Copies card={card} count={copies} />}
  </div>;
}
