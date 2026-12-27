import {
  bringBack,
  countOf,
  isOut,
  isRemoval,
  printingsOf,
  removeCards,
  addCards,
  ruleOut,
} from '../../logic/cube.ts';
import { lostPackageMessage, onlyPackagedIds } from '../../logic/packages.ts';
import { closeDialog } from '../../state/dialog.ts';
import { cubeOf, editCube, setRemoval, useCubes } from '../../state/store.ts';
import type { Card, Cube } from '../../types.ts';
import { Copies } from '../shared/Copies.tsx';
import { Checkbox } from '../shared/Checkbox.tsx';
import { CardFacts } from './CardFacts.tsx';
import { DialogActions } from './DialogActions.tsx';
import { CardPackages } from './packages/CardPackages.tsx';
import { LeaderPackage } from './packages/LeaderPackage.tsx';

/** Everything about one card, and what the open cube does with it. */
export function CardDetails({ card }: { card: Card }) {
  const state = useCubes();
  const cube = cubeOf(state);
  const { id } = card;
  const inCube = cube.cards.includes(id);
  const ruledOut = isOut(cube, id);
  const isLeader = card.type === 'leader';
  const hasPackages = cube.modifications.packagedCards;
  const isOnlyPackaged = onlyPackagedIds(cube).has(id);
  const message = lostPackageMessage(cube, card);

  const closeAndEdit = (edit: (cube: Cube) => Cube) => {
    closeDialog();
    editCube(edit, message);
  };
  const toggleInCube = () => {
    closeAndEdit((current) =>
      inCube ? removeCards(current, [id]) : addCards(current, [id], printingsOf([card])),
    );
  };
  const toggleRuledOut = () => {
    closeAndEdit((current) => (ruledOut ? bringBack(current, id) : ruleOut(current, id)));
  };

  return (
    <CardFacts card={card}>
      {card.kind === 'main' && (
        <Checkbox
          checked={isRemoval(state.removal, card)}
          onChange={(checked) => setRemoval(id, checked)}
        >
          Counts as removal
        </Checkbox>
      )}
      {hasPackages && isLeader && inCube && <LeaderPackage cube={cube} leader={card} />}
      {hasPackages && isLeader && !inCube && (
        <p className="dim">Add this leader to the cube to package cards with it.</p>
      )}
      {hasPackages && !isLeader && <CardPackages cube={cube} card={card} />}
      {!cube.singleton && !ruledOut && (
        <div className="copies-row">
          In this cube <Copies card={card} count={countOf(cube, id)} />
        </div>
      )}
      <DialogActions>
        {!isOnlyPackaged && (
          <>
            <button onClick={toggleInCube}>{inCube ? 'Remove from cube' : 'Add to cube'}</button>
            <button onClick={toggleRuledOut}>{ruledOut ? 'Bring back' : 'Rule out'}</button>
          </>
        )}
        <button onClick={closeDialog}>Close</button>
      </DialogActions>
    </CardFacts>
  );
}
