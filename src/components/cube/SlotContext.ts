import { createContext } from 'react';

/** The count in the cube panel whose cards are shown in the list, and ways to change it. */
export const SlotContext = createContext<{ slot: string | null; toggle: (slot: string) => void; clear: () => void }>({ slot: null, toggle: () => {}, clear: () => {} });
