import type { CardListControls } from '../../hooks/useCardList.ts';
import { useSave } from '../../hooks/useSave.ts';
import { usePhone } from '../../hooks/usePhone.ts';
import type { Order } from '../../logic/cards.ts';
import { addCards, isOut } from '../../logic/cube.ts';
import { plural } from '../../logic/text.ts';
import { resetCube } from '../../state/cloud.ts';
import { editCube } from '../../state/store.ts';
import { Pager } from './Pager.tsx';
import { QuickAspects, QuickCosts } from './QuickFilters.tsx';
import { TypePicker } from './TypePicker.tsx';

const ORDERS: [Order, string][] = [['aspect', 'aspect'], ['cost', 'cost'], ['name', 'name'], ['set', 'set'], ['power', 'power'], ['hp', 'HP']];

/** Everything above the cards. */
export function Toolbar({ controls }: { controls: CardListControls }) {
  const { list, setFilters } = controls, { shown, filters, source: { cube } } = list;
  const chosen = new Set(cube.cards);
  const inside = shown.filter((c) => chosen.has(c.id)).map((c) => c.id), out = shown.filter((c) => isOut(cube, c.id)).length;
  const addable = shown.filter((c) => !chosen.has(c.id) && !isOut(cube, c.id)).map((c) => c.id);
  const { cloud, ruledOut, canReset, saveAll } = useSave();
  return <div id="top">
    <TypePicker list={list} setFilters={setFilters} />
    <div className="bar">
      <span id="count" aria-live="polite">{plural(shown.length, 'card')}, {inside.length} in cube{out > 0 && `, ${out} ruled out`}</span>
      <button id="addAll" disabled={!addable.length} onClick={() => editCube((q) => addCards(q, addable), `Added ${plural(addable.length, 'card')}`)}>Add all {shown.length - out}</button>
      {cloud !== 'none' && <button id="reset" disabled={!canReset} title="Put this cube back to how it was last saved to your account" onClick={resetCube}>Reset unsaved changes</button>}
      <button id="save" disabled={cloud === 'saving' || (!ruledOut && cloud !== 'unsaved')} title={cloud === 'none' ? 'Hide the cards you have ruled out' : 'Hide the cards you have ruled out, and save to your account'} onClick={saveAll}>Save choices{ruledOut > 0 && ` (${ruledOut})`}</button>
      <select id="sort" aria-label="Sort by" value={filters.sort} onChange={(e) => setFilters((old) => ({ ...old, sort: e.target.value as Order }))}>
        {ORDERS.map(([order, name]) => <option key={order} value={order}>Sort by {name}</option>)}
      </select>
      <QuickAspects list={list} setFilters={setFilters} />
    </div>
    {usePhone() && <Pager controls={controls} />}
    <QuickCosts list={list} setFilters={setFilters} />
  </div>;
}
