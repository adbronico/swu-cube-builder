import { byId, code } from '../../logic/cards.ts';
import { bringBack, countOf, isOut, isRemoval, ruleOut, toggleCard } from '../../logic/cube.ts';
import { cap } from '../../logic/text.ts';
import { closeDialog } from '../../state/dialog.ts';
import { cubeOf, editCube, setRemoval, useCubes } from '../../state/store.ts';
import type { Card, Cube } from '../../types.ts';
import { CardImage } from '../cards/CardImage.tsx';
import { Copies } from '../cards/Copies.tsx';
import { statsOf } from '../cards/image-source.ts';

function factsOf(card: Card): string {
  return [cap(card.type), card.arena && cap(card.arena), card.cost !== null && `Cost ${card.cost}`, statsOf(card),
    card.upgrade && `+${card.upgrade[0]} / +${card.upgrade[1]} as upgrade`, card.unique && 'Unique', cap(card.rarity)].filter(Boolean).join(' · ');
}

/** Everything about one card. */
export function CardDetails({ id }: { id: string }) {
  const state = useCubes(), cube = cubeOf(state), card = byId.get(id)!, out = isOut(cube, id);
  const rules = [card.text, card.backText && `Deployed: ${card.backText}`, card.extraText].filter(Boolean);
  const closeAnd = (edit: (q: Cube) => Cube) => () => { closeDialog(); editCube(edit); };
  return <div className="details">
    <div className="art"><CardImage card={card} />{card.type === 'leader' && <CardImage card={card} back />}</div>
    <div className="copy">
      <h3>{card.title}</h3>
      <div className="dim">{card.subtitle}</div>
      <p>{factsOf(card)}<br /><span className="dim">{card.aspects.map(cap).join(', ') || 'No aspect'}<br />{card.traits.map(cap).join(', ')}</span></p>
      {rules.map((text) => <p key={text} className="rules">{text}</p>)}
      <p className="dim">{card.printings.map(code).join(', ')}</p>
      {card.kind === 'main' && <label><input type="checkbox" checked={isRemoval(state.removal, card)} onChange={(e) => setRemoval(id, e.target.checked)} /> Counts as removal</label>}
      {!cube.singleton && !out && <div className="copies-row">In this cube <Copies card={card} count={countOf(cube, id)} /></div>}
      <div className="end">
        <button onClick={closeAnd((q) => toggleCard(q, id))}>{cube.cards.includes(id) ? 'Remove from cube' : 'Add to cube'}</button>
        <button onClick={closeAnd((q) => (out ? bringBack(q, id) : ruleOut(q, id)))}>{out ? 'Bring back' : 'Rule out'}</button>
        <button onClick={closeDialog}>Close</button>
      </div>
    </div>
  </div>;
}
