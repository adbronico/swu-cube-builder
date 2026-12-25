import { useSyncExternalStore } from 'react';

const phone = matchMedia('(max-width: 1000px)'); // the same width as the phone layout in style.css

function subscribe(listener: () => void) {
  phone.addEventListener('change', listener);
  return () => phone.removeEventListener('change', listener);
}

/** Whether the page has its phone layout. */
export const usePhone = () => useSyncExternalStore(subscribe, () => phone.matches);
