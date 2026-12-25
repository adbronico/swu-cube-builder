import { useState, type FormEvent } from 'react';
import { closeDialog } from '../../state/dialog.ts';
import { DialogActions } from './DialogActions.tsx';
import { DialogTitle } from './DialogTitle.tsx';

interface Props {
  title: string;
  /** The name to start with. */
  value: string;
  onSave: (name: string) => void;
}

/** Asks for a cube's name. */
export function NameDialog({ title, value, onSave }: Props) {
  const [name, setName] = useState(value);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed) {
      closeDialog();
      onSave(trimmed);
    }
  };

  return (
    <form onSubmit={onSubmit}>
      <DialogTitle>{title}</DialogTitle>
      <input
        id="name"
        aria-label="Cube name"
        autoFocus
        required
        maxLength={80}
        value={name}
        onChange={(event) => setName(event.target.value)}
        onFocus={(event) => event.target.select()}
      />
      <DialogActions>
        <button type="button" onClick={closeDialog}>
          Cancel
        </button>
        <button>Save</button>
      </DialogActions>
    </form>
  );
}
