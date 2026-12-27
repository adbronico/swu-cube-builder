import { MAX_COPIES } from '../../logic/merge.ts';

interface Props {
  /** What is counted, for screen readers. */
  label: string;
  count: number;
  /** The lowest number that can be set. */
  min?: number;
  onChange: (by: number) => void;
}

/** A number of copies, with buttons for one fewer and one more. */
export function Stepper({ label, count, min = 0, onChange }: Props) {
  return (
    <div className="copies" role="group" aria-label={label}>
      <button
        type="button"
        aria-label="One fewer"
        disabled={count <= min}
        onClick={() => onChange(-1)}
      >
        −
      </button>
      <span aria-live="polite">{count}</span>
      <button
        type="button"
        aria-label="One more"
        disabled={count >= MAX_COPIES}
        onClick={() => onChange(1)}
      >
        +
      </button>
    </div>
  );
}
