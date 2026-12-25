import { byId, code } from '../../logic/cards.ts';
import {
  bringBack,
  countOf,
  isOut,
  isRemoval,
  removeCards,
  addCards,
  ruleOut,
} from '../../logic/cube.ts';
import { cap } from '../../logic/text.ts';
import { closeDialog } from '../../state/dialog.ts';
import { cubeOf, editCube, setRemoval, useCubes } from '../../state/store.ts';
import type { Card, Cube } from '../../types.ts';
import { CardImage } from '../cards/CardImage.tsx';
import { Copies } from '../cards/Copies.tsx';
import { statsOf } from '../cards/image-source.ts';
import { Checkbox } from '../shared/Checkbox.tsx';
import { DialogActions } from './DialogActions.tsx';
import { DialogTitle } from './DialogTitle.tsx';

/** Everything about one card. */
export function CardDetails({ id }: { id: string }) {
  const state = useCubes();
  const cube = cubeOf(state);
  const card = byId.get(id)!;
  const inCube = cube.cards.includes(id);
  const ruledOut = isOut(cube, id);

  const closeAndEdit = (edit: (cube: Cube) => Cube) => {
    closeDialog();
    editCube(edit);
  };
  const toggleInCube = () => {
    closeAndEdit((current) => (inCube ? removeCards(current, [id]) : addCards(current, [id])));
  };
  const toggleRuledOut = () => {
    closeAndEdit((current) => (ruledOut ? bringBack(current, id) : ruleOut(current, id)));
  };

  return (
    <div className="details">
      <div className="art">
        <CardImage card={card} />
        {card.type === 'leader' && <CardImage card={card} back />}
      </div>
      <div className="copy">
        <DialogTitle>{card.title}</DialogTitle>
        <div className="dim">{card.subtitle}</div>
        <CardFacts card={card} />
        {card.kind === 'main' && (
          <Checkbox
            checked={isRemoval(state.removal, card)}
            onChange={(checked) => setRemoval(id, checked)}
          >
            Counts as removal
          </Checkbox>
        )}
        {!cube.singleton && !ruledOut && (
          <div className="copies-row">
            In this cube <Copies card={card} count={countOf(cube, id)} />
          </div>
        )}
        <DialogActions>
          <button onClick={toggleInCube}>{inCube ? 'Remove from cube' : 'Add to cube'}</button>
          <button onClick={toggleRuledOut}>{ruledOut ? 'Bring back' : 'Rule out'}</button>
          <button onClick={closeDialog}>Close</button>
        </DialogActions>
      </div>
    </div>
  );
}

/** What is printed on the card. */
function CardFacts({ card }: { card: Card }) {
  const facts = [
    cap(card.type),
    card.arena && cap(card.arena),
    card.cost !== null && `Cost ${card.cost}`,
    statsOf(card),
    card.upgrade && `+${card.upgrade[0]} / +${card.upgrade[1]} as upgrade`,
    card.unique && 'Unique',
    cap(card.rarity),
  ];
  const rules = [card.text, card.backText && `Deployed: ${card.backText}`, card.extraText];

  return (
    <>
      <p>
        {facts.filter(Boolean).join(' · ')}
        <br />
        <span className="dim">
          {card.aspects.map(cap).join(', ') || 'No aspect'}
          <br />
          {card.traits.map(cap).join(', ')}
        </span>
      </p>
      {rules.filter(Boolean).map((text) => (
        <p key={text} className="rules">
          {text}
        </p>
      ))}
      <p className="dim">{card.printings.map(code).join(', ')}</p>
    </>
  );
}
