// Which window is open over the page, if any.
import type { Card } from '../types.ts';
import { createStore } from './create-store.ts';

export type DialogState =
  /** The card as it was shown, because it may be another printing than the newest. */
  | { kind: 'details'; card: Card }
  /** A card in someone else's cube. */
  | { kind: 'sharedDetails'; card: Card }
  | { kind: 'newCube' }
  | { kind: 'name'; title: string; value: string; onSave: (name: string) => void }
  | { kind: 'notes' }
  | { kind: 'account' }
  | { kind: 'export' }
  | { kind: 'import' }
  | { kind: 'share'; id: string }
  | { kind: 'link'; link: string };

export const dialogStore = createStore<DialogState | null>(null);
export const openDialog = (dialog: DialogState) => dialogStore.set(dialog);
export const closeDialog = () => dialogStore.set(null);
