import { SIDE } from '../../logic/cards.ts';
import { withUncappedLeaders } from '../../logic/cube.ts';
import { shareOf } from '../../logic/targets.ts';
import { cap } from '../../logic/text.ts';
import { editCube } from '../../state/store.ts';
import type { Side } from '../../types.ts';
import { Checkbox } from '../shared/Checkbox.tsx';
import { Section } from '../shared/Section.tsx';
import { AspectColumns, type AspectRow } from './AspectColumns.tsx';
import { useCubeCards } from './useCubeCards.ts';

export function Leaders() {
  const { cube, all, sides } = useCubeCards();

  const hasLeader = (side: Side) => all.some((card) => card.kind === 'leader' && card.col === side);
  const goalFor = (side: Side) => {
    if (cube.uncapLeaders) {
      return undefined;
    }
    return shareOf(cube.goals.leader, sides, side);
  };
  const rows: AspectRow[] = SIDE.filter((side) => sides.includes(side) || hasLeader(side)).map(
    (side) => ({
      name: cap(side),
      slot: (aspect) => `leader:${aspect}:${side}`,
      goal: goalFor(side),
    }),
  );

  return (
    <Section title="Leaders">
      <AspectColumns rows={rows} />
      <Checkbox
        checked={cube.uncapLeaders}
        onChange={(isOn) => editCube((current) => withUncappedLeaders(current, isOn))}
      >
        No cap on leaders
      </Checkbox>
    </Section>
  );
}
