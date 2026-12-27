import { closeDialog } from '../../state/dialog.ts';
import type { Card } from '../../types.ts';
import { CardFacts } from './CardFacts.tsx';
import { DialogActions } from './DialogActions.tsx';

/** Everything about a card in a shared cube. Nothing can be changed here: the visitor's own cube is not on screen. */
export function SharedCardDetails({ card }: { card: Card }) {
  return (
    <CardFacts card={card}>
      <DialogActions>
        <button onClick={closeDialog}>Close</button>
      </DialogActions>
    </CardFacts>
  );
}
