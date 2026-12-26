import { NumberField } from '../shared/NumberField.tsx';
import { Bar } from './Bar.tsx';

interface Props {
  name: string;
  count: number;
  goal: number;
  /** Left out for a target that follows from the others, and cannot be changed itself. */
  onChange?: (goal: number) => void;
}

/** A count with its target. */
export function Goal({ name, count, goal, onChange }: Props) {
  const isOver = goal > 0 && count > goal;
  return (
    <div className="goal">
      <span>{name}</span>
      <Bar count={count} goal={goal} />
      <span className={isOver ? 'over' : ''}>{count} /</span>
      {onChange ? (
        <NumberField label={`${name} target`} value={goal} min={0} max={9999} onCommit={onChange} />
      ) : (
        <span className="fixed-goal">{goal}</span>
      )}
    </div>
  );
}
