import { createStore } from './create-store.ts';

export const BROWSER_ONLY = 'Your cubes are saved in this browser only. Use Export for a backup.';
/** Tells where the cubes are saved. */
export const saveStatus = createStore(BROWSER_ONLY);
