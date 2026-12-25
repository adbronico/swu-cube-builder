// The short message in the corner.
import { createStore } from './create-store.ts';

const SHOW_MS = 5000;

export interface Toast {
  message: string;
  undo?: () => void;
}
export const toastStore = createStore<Toast | null>(null);
let timer: ReturnType<typeof setTimeout>;

/** Takes away a message with an Undo button. */
export function clearUndoToast(): void {
  if (toastStore.get()?.undo) {
    toastStore.set(null);
  }
}

/** Shows a message, with an Undo button if there is a way to undo. */
export function toast(message: string, undo?: () => void): void {
  toastStore.set({ message, undo });
  clearTimeout(timer);
  timer = setTimeout(() => toastStore.set(null), SHOW_MS);
}
