import { cardsOf } from '../../logic/cards.ts';
import { countsLeaders, deckGoals, withDraft, withGoals, withSingleton } from '../../logic/cube.ts';
import { same } from '../../logic/merge.ts';
import { PLAYER_COUNTS, goalsFor } from '../../logic/targets.ts';
import { plural } from '../../logic/text.ts';
import { editCube } from '../../state/store.ts';
import type { Goals } from '../../types.ts';
import { ButtonGroup } from '../shared/ButtonGroup.tsx';
import { Checkbox } from '../shared/Checkbox.tsx';
import { DraftFields } from '../shared/DraftFields.tsx';
import { Section } from '../shared/Section.tsx';
import { Toggle } from '../shared/Toggle.tsx';
import { Goal } from './Goal.tsx';
import { movedOutMessage } from './moved-out.ts';
import { Seats } from './Seats.tsx';
import { useCubeCards } from './useCubeCards.ts';

/** How big the cube should be, and how many players it is enough for. */
export function Targets() {
  const { cube, all, pack } = useCubeCards();
  const { goals, draft } = cube;
  const leaders = all.filter((card) => card.kind === 'leader').length;
  const unknown = cube.cards.length - cardsOf(cube.cards).length;
  const packName = cube.rareBases ? 'Draft packs' : 'Main deck';

  const setPlayers = (players: number) => {
    const message = `Targets set for ${players} players`;
    editCube((current) => withGoals(current, goalsFor(players, current.draft)), message);
  };
  const setGoal = (kind: keyof Goals) => (value: number) => {
    editCube((current) => ({ ...current, goals: { ...current.goals, [kind]: value } }));
  };

  const setSingleton = (isOn: boolean) => {
    const message = movedOutMessage(cube, withSingleton(cube, isOn));
    editCube((current) => withSingleton(current, isOn), message);
  };

  return (
    <Section title="Size and targets">
      <ButtonGroup label="Set targets for">
        {PLAYER_COUNTS.map((players) => (
          <Toggle
            key={players}
            on={same(goalsFor(players, draft), goals)}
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
          <Goal name="Leaders" count={leaders} goal={goals.leader} onChange={setGoal('leader')} />
        )}
        {countsLeaders(cube) ? (
          <>
            <Goal name={packName} count={pack.length} goal={deckGoals(cube).main} />
            <Goal
              name="Total"
              count={leaders + pack.length}
              goal={goals.main}
              onChange={setGoal('main')}
            />
          </>
        ) : (
          <Goal name={packName} count={pack.length} goal={goals.main} onChange={setGoal('main')} />
        )}
      </div>
      <Checkbox checked={cube.singleton} onChange={setSingleton}>
        Singleton (one of each card)
      </Checkbox>
      <DraftFields
        draft={draft}
        canCountLeaders={!cube.uncapLeaders}
        onChange={(next) => editCube((current) => withDraft(current, next))}
      />
      <Seats cube={cube} leaders={leaders} packCards={pack.length} />
      {unknown > 0 && (
        <p className="over">
          {plural(unknown, 'card')} in this cube not found in the current card list.
        </p>
      )}
    </Section>
  );
}
