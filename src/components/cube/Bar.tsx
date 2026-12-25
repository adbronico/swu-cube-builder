interface Props {
  count: number;
  goal: number;
}

/** A line that fills up as a count gets closer to its target. */
export function Bar({ count, goal }: Props) {
  const percent = goal ? Math.min(100, (count / goal) * 100) : 0;
  return (
    <span className="track">
      <i style={{ width: `${percent}%` }} />
    </span>
  );
}
