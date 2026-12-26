import { useSyncExternalStore } from 'react';
import { watchMedia } from './watch-media.ts';

const phone = watchMedia('(max-width: 1000px)'); // the same width as the phone layout in style.css

/** Whether the page has its phone layout. */
export const usePhone = () => useSyncExternalStore(phone.subscribe, phone.matches);
