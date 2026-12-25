/** How far a count is towards its target. */
export const Bar = ({ n, goal }: { n: number; goal: number }) => <span className="track"><i style={{ width: `${goal ? Math.min(100, n / goal * 100) : 0}%` }} /></span>;

/** The style for a count: above its target, on it, below it, or zero. */
export const progress = (n: number, goal: number) => (n > goal ? 'over' : n && n === goal ? 'done' : n ? '' : 'zero');
