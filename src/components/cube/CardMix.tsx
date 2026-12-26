import { use } from 'react';
import { deckGoals } from '../../logic/cube.ts';
import { inSlot, onAspect } from '../../logic/filters.ts';
import { PAIRS, mixGoals, onAspectGoal } from '../../logic/targets.ts';
import { Section } from '../shared/Section.tsx';
import { Toggle } from '../shared/Toggle.tsx';
import { Bar } from './Bar.tsx';
import { SlotContext } from './SlotContext.ts';
import { useCubeCards } from './useCubeCards.ts';

/** How the draft packs split over units, removal and playable cards. */
export function CardMix() {
  return (
    <Section title="Card mix">
      <MixRow kind="unit" name="Units" />
      <MixRow kind="space" name="In space" />
      <MixRow kind="removal" name="Removal" />
      <Playable />
    </Section>
  );
}

interface MixRowProps {
  kind: 'unit' | 'space' | 'removal';
  name: string;
}

function MixRow({ kind, name }: MixRowProps) {
  const { cube, pack, source } = useCubeCards();
  const slots = use(SlotContext);
  const count = pack.filter((card) => inSlot(card, kind, source)).length;
  const [low, high] = mixGoals(deckGoals(cube), kind);

  return (
    <Toggle className="mix" on={slots.slot === kind} onClick={() => slots.toggle(kind)}>
      <span>{name}</span>
      <Bar count={count} goal={low} />
      <span className={rangeLook(count, low, high)}>
        {count} / {high ? `${low}–${high}` : `about ${low}`}
      </span>
    </Toggle>
  );
}

/** The class name for a count that should be in a range. One with only a rough target always looks the same. */
function rangeLook(count: number, low: number, high?: number): string {
  if (!count || !high || count < low) {
    return '';
  }
  return count > high ? 'over' : 'done';
}

/** The average number of on-aspect cards, over every pair of aspects and side the cube allows. */
function Playable() {
  const { cube, pack, sides } = useCubeCards();
  const goals = deckGoals(cube);
  const aspects: string[] = cube.aspects;

  const allPairs = PAIRS.map((pair) => pair.split('|'));
  const pairs =
    aspects.length > 1
      ? allPairs.filter((pair) => pair.every((aspect) => aspects.includes(aspect)))
      : [aspects];
  const deckSizes = sides.flatMap((side) =>
    pairs.map((pair) => pack.filter((card) => onAspect(card, pair, side)).length),
  );
  const total = deckSizes.reduce((sum, size) => sum + size, 0);
  const playable = Math.round(total / deckSizes.length);
  const goal = onAspectGoal(goals, cube.aspects, sides);

  return (
    <p className="dim note">
      On-aspect for a {aspects.length > 1 ? 'two' : 'one'}-primary deck:{' '}
      {withPercent(playable, pack.length)}, target {withPercent(goal, goals.main)}
    </p>
  );
}

function withPercent(count: number, total: number): string {
  return total ? `${count} (${Math.round((count / total) * 100)}%)` : `${count}`;
}
