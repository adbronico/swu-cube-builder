import { byId } from '../../logic/cards.ts';
import { closeDialog } from '../../state/dialog.ts';
import { CardFacts } from './CardFacts.tsx';
import { DialogActions } from './DialogActions.tsx';

/** Everything about a card in a shared cube. Nothing can be changed here: the visitor's own cube is not on screen. */
export function SharedCardDetails({ id }: { id: string }) {
  return (
    <CardFacts card={byId.get(id)!}>
      <DialogActions>
        <button onClick={closeDialog}>Close</button>
      </DialogActions>
    </CardFacts>
  );
}
