import type { ReactNode } from 'react';
import type { CardList } from '../../logic/card-list.ts';
import { VIEWS, VIEW_KEYS } from '../../logic/filters.ts';

/** A button that names the card types shown, and opens the menu to change them. Tapping elsewhere closes the menu. */
export function TypeMenu({ list, children }: { list: CardList; children: ReactNode }) {
  const { views } = list.filters;
  const names = VIEW_KEYS.filter((key) => views.has(key))
    .map((key) => VIEWS[key].label)
    .join(', ');

  return (
    <>
      <button id="type" popoverTarget="typeMenu" aria-label={`Card types: ${names}`}>
        <span className="names">{names}</span>
        <span>({list.shown.length})</span>
        <span aria-hidden="true">▾</span>
      </button>
      <div id="typeMenu" popover="auto">
        {/* Covers the page, or a tap beside the menu would close it and also pick the card there. */}
        <button
          className="outside"
          popoverTarget="typeMenu"
          popoverTargetAction="hide"
          aria-hidden="true"
          tabIndex={-1}
        />
        <div id="views" role="group" aria-label="Card types">
          {children}
        </div>
        <button className="full" popoverTarget="typeMenu" popoverTargetAction="hide">
          Done
        </button>
      </div>
    </>
  );
}
