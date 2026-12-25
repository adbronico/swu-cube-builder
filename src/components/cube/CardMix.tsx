import { use } from 'react';
import { inSlot, onAspect } from '../../logic/filters.ts';
import { PAIRS, mixGoals, onAspectGoal } from '../../logic/targets.ts';
import { Toggle } from '../shared/Toggle.tsx';
import { Bar } from './Bar.tsx';
import { SlotContext } from './SlotContext.ts';
import { useCubeCards } from './useCubeCards.ts';

/** How the draft packs split over units, removal and playable cards. */
export function CardMix() {
  return <>
    <h2>Card mix</h2>
    <MixRow kind="unit" name="Units" />
    <MixRow kind="space" name="In space" />
    <MixRow kind="removal" name="Removal" />
    <Playable />
  </>;
}

function MixRow({ kind, name }: { kind: 'unit' | 'space' | 'removal'; name: string }) {
  const { cube, pack, source } = useCubeCards(), slots = use(SlotContext);
  const n = pack.filter((c) => inSlot(c, kind, source)).length, [low, high] = mixGoals(cube.goals, kind);
  const look = !high || n < low ? '' : n > high ? 'over' : 'done';
  return <Toggle className="mix" on={slots.slot === kind} onClick={() => slots.toggle(kind)}>
    <span>{name}</span><Bar n={n} goal={low} /><span className={n ? look : ''}>{n} / {high ? `${low}–${high}` : `about ${low}`}</span>
  </Toggle>;
}

/** The average number of on-aspect cards, over every pair of aspects and side the cube allows. */
function Playable() {
  const { cube: { aspects, goals }, pack, sides } = useCubeCards();
  const pairs: string[][] = aspects.length > 1 ? PAIRS.map((p) => p.split('|')).filter((p) => p.every((a) => (aspects as string[]).includes(a))) : [aspects];
  const decks = sides.flatMap((side) => pairs.map((pair) => pack.filter((c) => onAspect(c, pair, side)).length));
  const playable = Math.round(decks.reduce((a, b) => a + b, 0) / decks.length), goal = onAspectGoal(goals, aspects, sides);
  const percent = (n: number, of: number) => (of ? ` (${Math.round(n / of * 100)}%)` : '');
  return <div className="dim note">
    On-aspect for a {aspects.length > 1 ? 'two' : 'one'}-primary deck: {playable}{percent(playable, pack.length)}, target {goal}{percent(goal, goals.main)}
  </div>;
}
