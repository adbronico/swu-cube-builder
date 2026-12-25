import { Section } from '../shared/Section.tsx';
import { useCubeCards } from './useCubeCards.ts';

const HEIGHT_PX = 42;
/** The last column also counts everything that costs more. */
const LAST_COST = 8;

/** A bar chart of what the main deck's cards cost. */
export function CostCurve() {
  const { main } = useCubeCards();
  const counts: number[] = Array(LAST_COST + 1).fill(0);
  for (const card of main) {
    counts[Math.min(card.cost ?? 0, LAST_COST)]++;
  }
  const highest = Math.max(1, ...counts);

  return (
    <Section title="Main deck by cost">
      <div id="curve">
        {counts.map((count, cost) => (
          <div key={cost}>
            {count}
            <i style={{ height: (count / highest) * HEIGHT_PX }} />
            {cost === LAST_COST ? `${cost}+` : cost}
          </div>
        ))}
      </div>
    </Section>
  );
}
