import { SIDE } from '../../logic/cards.ts';
import { cap } from '../../logic/text.ts';
import { editCube } from '../../state/store.ts';
import type { Side } from '../../types.ts';
import { AspectColumns } from './AspectColumns.tsx';
import { useCubeCards } from './useCubeCards.ts';

export function Leaders() {
  const { cube, all, sides } = useCubeCards();
  const goal = (side: Side) => (cube.uncapLeaders ? undefined : sides.includes(side) ? cube.goals.leader / sides.length : 0);
  const shown = SIDE.filter((side) => sides.includes(side) || all.some((c) => c.kind === 'leader' && c.col === side));
  return <>
    <h2>Leaders</h2>
    <AspectColumns rows={shown.map((side) => ({ name: cap(side), slot: (a) => `leader:${a}:${side}`, goal: goal(side) }))} />
    <label className="check"><input type="checkbox" checked={cube.uncapLeaders} onChange={(e) => editCube({ uncapLeaders: e.target.checked })} /> No cap on leaders</label>
  </>;
}
