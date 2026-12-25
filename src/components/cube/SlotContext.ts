import { createContext } from 'react';

/** A slot is one of the counts in the cube panel, written as "kind:detail:detail", such as "main:command:heroism". */
interface Slots {
  /** The slot whose cards the list shows, if any. */
  slot: string | null;
  /** Shows a slot's cards, or everything again if they were already shown. */
  toggle: (slot: string) => void;
  clear: () => void;
}

export const SlotContext = createContext<Slots>({
  slot: null,
  toggle: () => {},
  clear: () => {},
});
