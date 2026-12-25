import { cardsOf } from '../../logic/cards.ts';
import { withGoals } from '../../logic/cube.ts';
import { same } from '../../logic/merge.ts';
import { LEADERS_DEALT, draftFormat, goalsFor } from '../../logic/targets.ts';
import { plural } from '../../logic/text.ts';
import { editCube } from '../../state/store.ts';
import type { Goals } from '../../types.ts';
import { NumberField } from '../shared/NumberField.tsx';
import { Toggle } from '../shared/Toggle.tsx';
import { Bar } from './Bar.tsx';
import { useCubeCards } from './useCubeCards.ts';

/** How big the cube should be, and how many players it is enough for. */
export function Targets() {
  const { cube, all, pack } = useCubeCards(), { goals, uncapLeaders } = cube;
  const leaders = all.filter((c) => c.kind === 'leader').length, unknown = cube.cards.length - cardsOf(cube.cards).length;
  return <>
    <h2>Size and targets</h2>
    <div className="chips" role="group" aria-label="Set targets for">
      {[2, 4, 8].map((n) => <Toggle key={n} on={same(goalsFor(n), goals)} onClick={() => editCube((q) => withGoals(q, goalsFor(n)), `Targets set for ${n} players`)}>{n} players</Toggle>)}
    </div>
    <div id="goals">
      {uncapLeaders
        ? <div className="goal"><span>Leaders</span><span /><span>{leaders}</span><span className="dim">no cap</span></div>
        : <Goal name="Leaders" goal="leader" goals={goals} n={leaders} />}
      <Goal name={cube.rareBases ? 'Draft packs' : 'Main deck'} goal="main" goals={goals} n={pack.length} />
    </div>
    <label className="check"><input type="checkbox" checked={cube.singleton} onChange={(e) => editCube({ singleton: e.target.checked })} /> Singleton (one of each card)</label>
    <Seats goals={goals} leaders={leaders} packCards={pack.length} />
    {unknown > 0 && <div className="over">{plural(unknown, 'card')} in this cube not found in the current card list.</div>}
  </>;
}

function Goal({ name, goal, goals, n }: { name: string; goal: keyof Goals; goals: Goals; n: number }) {
  const target = goals[goal];
  return <div className="goal">
    <span>{name}</span><Bar n={n} goal={target} /><span className={target && n > target ? 'over' : ''}>{n} /</span>
    <NumberField label={`${name} target`} value={target} min={0} max={9999} onCommit={(value) => editCube((q) => ({ ...q, goals: { ...q.goals, [goal]: value } }))} />
  </div>;
}

function Seats({ goals, leaders, packCards }: { goals: Goals; leaders: number; packCards: number }) {
  const { packs, size } = draftFormat(goals), filled = Math.floor(packCards / size);
  const seats = Math.floor(Math.min(leaders / LEADERS_DEALT, filled / packs));
  return <div className="dim">
    {filled} of {Math.floor(goals.main / size)} packs of {size} filled.<br />
    Enough for {plural(seats, 'player')}: {packs} packs and {LEADERS_DEALT} dealt leaders each, for decks of 30 or more.
  </div>;
}
