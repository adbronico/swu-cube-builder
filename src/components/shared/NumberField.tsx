import { useState } from 'react';

interface Props {
  id?: string;
  label: string;
  value: number;
  min: number;
  max: number;
  onCommit: (value: number) => void;
}

/** A number that takes effect once it is entered, not while it is being typed. */
export function NumberField({ id, label, value, min, max, onCommit }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    setDraft(null);
    const next = Math.min(max, Math.max(min, Math.round(Number(draft)) || min));
    if (next !== value) onCommit(next);
  };
  return <input type="number" id={id} aria-label={label} min={min} max={max} value={draft ?? value}
    onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); }} />;
}
