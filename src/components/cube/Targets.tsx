import { cardsOf } from '../../logic/cards.ts';
import { withGoals } from '../../logic/cube.ts';
import { same } from '../../logic/merge.ts';
import { LEADERS_DEALT, draftFormat, goalsFor } from '../../logic/targets.ts';
import { plural } from '../../logic/text.ts';
import { editCube } from '../../state/store.ts';
import type { Goals } from '../../types.ts';
import { ButtonGroup } from '../shared/ButtonGroup.tsx';
import { Checkbox } from '../shared/Checkbox.tsx';
import { NumberField } from '../shared/NumberField.tsx';
import { Section } from '../shared/Section.tsx';
import { Toggle } from '../shared/Toggle.tsx';
import { Bar } from './Bar.tsx';
import { useCubeCards } from './useCubeCards.ts';

const PLAYER_COUNTS = [2, 4, 8];

/** How big the cube should be, and how many players it is enough for. */
export function Targets() {
  const { cube, all, pack } = useCubeCards();
  const { goals } = cube;
  const leaders = all.filter((card) => card.kind === 'leader').length;
  const unknown = cube.cards.length - cardsOf(cube.cards).length;

  const setPlayers = (players: number) => {
    const message = `Targets set for ${players} players`;
    editCube((current) => withGoals(current, goalsFor(players)), message);
  };

  return (
    <Section title="Size and targets">
      <ButtonGroup label="Set targets for">
        {PLAYER_COUNTS.map((players) => (
          <Toggle
            key={players}
            on={same(goalsFor(players), goals)}
            onClick={() => setPlayers(players)}
          >
            {players} players
          </Toggle>
        ))}
      </ButtonGroup>
      <div id="goals">
        {cube.uncapLeaders ? (
          <div className="goal">
            <span>Leaders</span>
            <span />
            <span>{leaders}</span>
            <span className="dim">no cap</span>
          </div>
        ) : (
          <Goal name="Leaders" kind="leader" goals={goals} count={leaders} />
        )}
        <Goal
          name={cube.rareBases ? 'Draft packs' : 'Main deck'}
          kind="main"
          goals={goals}
          count={pack.length}
        />
      </div>
      <Checkbox checked={cube.singleton} onChange={(singleton) => editCube({ singleton })}>
        Singleton (one of each card)
      </Checkbox>
      <Seats goals={goals} leaders={leaders} packCards={pack.length} />
      {unknown > 0 && (
        <p className="over">
          {plural(unknown, 'card')} in this cube not found in the current card list.
        </p>
      )}
    </Section>
  );
}

interface GoalProps {
  name: string;
  kind: keyof Goals;
  goals: Goals;
  count: number;
}

/** A count with its target, which can be changed. */
function Goal({ name, kind, goals, count }: GoalProps) {
  const goal = goals[kind];
  const isOver = goal > 0 && count > goal;
  const setGoal = (value: number) => {
    editCube((cube) => ({ ...cube, goals: { ...cube.goals, [kind]: value } }));
  };

  return (
    <div className="goal">
      <span>{name}</span>
      <Bar count={count} goal={goal} />
      <span className={isOver ? 'over' : ''}>{count} /</span>
      <NumberField label={`${name} target`} value={goal} min={0} max={9999} onCommit={setGoal} />
    </div>
  );
}

interface SeatsProps {
  goals: Goals;
  leaders: number;
  packCards: number;
}

/** How many packs the cards fill, and how many players can draft with them. */
function Seats({ goals, leaders, packCards }: SeatsProps) {
  const { packs, size } = draftFormat(goals);
  const allPacks = Math.floor(goals.main / size);
  const filledPacks = Math.floor(packCards / size);
  const players = Math.floor(Math.min(leaders / LEADERS_DEALT, filledPacks / packs));

  return (
    <p className="dim">
      {filledPacks} of {allPacks} packs of {size} filled.
      <br />
      Enough for {plural(players, 'player')}: {packs} packs and {LEADERS_DEALT} dealt leaders each,
      for decks of 30 or more.
    </p>
  );
}
