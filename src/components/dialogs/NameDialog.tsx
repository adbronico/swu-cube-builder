import { useState, type FormEvent } from 'react';
import { closeDialog } from '../../state/dialog.ts';

/** Asks for a cube's name. */
export function NameDialog({ title, value, onSave }: { title: string; value: string; onSave: (name: string) => void }) {
  const [name, setName] = useState(value);
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    closeDialog();
    onSave(name.trim());
  };
  return <form onSubmit={onSubmit}>
    <h3>{title}</h3>
    <input id="name" aria-label="Cube name" autoFocus required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} onFocus={(e) => e.target.select()} />
    <div className="end"><button type="button" onClick={closeDialog}>Cancel</button><button>Save</button></div>
  </form>;
}
