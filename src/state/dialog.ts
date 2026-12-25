// Which window is open over the page, if any.
import type { Cube } from '../types.ts';
import { createStore } from './create-store.ts';

export type DialogState =
  | { kind: 'details'; id: string }
  | { kind: 'name'; title: string; value: string; onSave: (name: string) => void }
  | { kind: 'notes' }
  | { kind: 'account' }
  | { kind: 'export' }
  | { kind: 'import' }
  | { kind: 'link'; link: string }
  | { kind: 'sharedCube'; cube: Cube; missed: number; onAdded: () => void };

export const dialogStore = createStore<DialogState | null>(null);
export const openDialog = (dialog: DialogState) => dialogStore.set(dialog);
export const closeDialog = () => dialogStore.set(null);
