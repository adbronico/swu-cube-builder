import { useSyncExternalStore } from 'react';
import { watchMedia } from './watch-media.ts';

const short = watchMedia('(max-height: 850px)'); // the same height as in style.css

/** Whether the window is too low for three rows of cards that can still be read, as on most laptops. */
export const useShortWindow = () => useSyncExternalStore(short.subscribe, short.matches);
