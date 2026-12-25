import { useState } from 'react';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  onCommit: (value: number) => void;
}

/** A number that takes effect once it is entered, not while it is being typed. */
export function NumberField({ label, value, min, max, onCommit }: Props) {
  const [draft, setDraft] = useState<string | null>(null); // what is being typed, if anything
  const commit = () => {
    if (draft === null) {
      return;
    }
    setDraft(null);
    const next = Math.min(max, Math.max(min, Math.round(Number(draft)) || min));
    if (next !== value) {
      onCommit(next);
    }
  };

  return (
    <input
      type="number"
      aria-label={label}
      min={min}
      max={max}
      value={draft ?? value}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          commit();
        }
      }}
    />
  );
}
