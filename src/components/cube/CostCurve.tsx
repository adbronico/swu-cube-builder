import { useCubeCards } from './useCubeCards.ts';

const HEIGHT = 42;

export function CostCurve() {
  const counts: number[] = Array(9).fill(0);
  for (const c of useCubeCards().main) counts[Math.min(c.cost ?? 0, 8)]++;
  const most = Math.max(1, ...counts);
  return <>
    <h2>Main deck by cost</h2>
    <div id="curve">{counts.map((n, cost) => <div key={cost}>{n}<i style={{ height: n / most * HEIGHT }} />{cost === 8 ? '8+' : cost}</div>)}</div>
  </>;
}
