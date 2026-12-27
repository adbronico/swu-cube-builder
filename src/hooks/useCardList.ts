import { useState } from 'react';
import { followCube, makeList, remakeInPlace } from '../logic/card-list.ts';
import { NO_FILTERS, type Filters } from '../logic/filters.ts';
import { layoutOf, pageAt, pageStarts, type PageRoom } from '../logic/pages.ts';
import { useStore } from '../state/create-store.ts';
import { synergyStore } from '../state/synergy.ts';
import { cubeOf, openedCube, useCubes } from '../state/store.ts';
import type { Card } from '../types.ts';
import { usePhone } from './usePhone.ts';
import { useShortWindow } from './useShortWindow.ts';

// The same rows and columns as in style.css.
const PC_ROOM: PageRoom = { rows: 3, columns: 5, hasWideLeaders: true };
const LOW_WINDOW_ROOM: PageRoom = { ...PC_ROOM, rows: 2 };
const LEADERS_ROOM: PageRoom = { rows: 4, columns: 3, hasWideLeaders: false };
/** A phone scrolls, so there only the number of cards matters. */
const PHONE_ROOM: PageRoom = { rows: 5, columns: 2, hasWideLeaders: false };

/** The filtered list of cards, and the page of it that is open. It follows every change to the cube. */
export function useCardList() {
  const state = useCubes();
  const { removal } = state;
  const synergyGroups = useStore(synergyStore);
  const cube = cubeOf(state);
  const phone = usePhone();
  const shortWindow = useShortWindow();
  const roomFor = (cards: Card[]): PageRoom => {
    if (phone) {
      return PHONE_ROOM;
    }
    if (layoutOf(cards) === 'pair') {
      return LEADERS_ROOM;
    }
    return shortWindow ? LOW_WINDOW_ROOM : PC_ROOM;
  };

  // The list depends on what was in it before the cube changed, so it is state and not worked out on each render.
  // Setting state here makes React render again at once, before anything outdated is shown.
  const [list, setList] = useState(() => makeList(NO_FILTERS, { cube, removal, synergyGroups }));
  const { source } = list;
  if (
    source.cube !== cube ||
    source.removal !== removal ||
    source.synergyGroups !== synergyGroups
  ) {
    setList(followCube(list, { cube, removal, synergyGroups }, roomFor(list.shown)));
  }

  const starts = pageStarts(list.shown, roomFor(list.shown));
  const page = pageAt(starts, list.at);
  const lastPage = starts.length - 1;
  const cardsOn = (index: number) =>
    index > lastPage ? [] : list.shown.slice(starts[index], starts[index + 1]);

  /** Applies new filters, and starts again at the first page. */
  const setFilters = (change: (filters: Filters) => Filters) => {
    setList((old) => makeList(change(old.filters), old.source));
  };
  /**
   * Takes out the cards that do not match anymore, such as picked ones while only undecided cards are shown. Picking
   * leaves them in place, so this is for a click on something else. That click may have just changed the cube.
   */
  const refresh = () => {
    const current = { cube: openedCube(), removal, synergyGroups };
    setList((old) => remakeInPlace(old, current, roomFor(old.shown)));
  };
  const goTo = (index: number) => {
    const nearest = Math.max(0, Math.min(lastPage, index));
    setList((old) => ({ ...old, at: starts[nearest] }));
  };

  return {
    list,
    page,
    lastPage,
    pageCards: cardsOn(page),
    nextCards: cardsOn(page + 1),
    setFilters,
    refresh,
    goTo,
  };
}

export type CardListControls = ReturnType<typeof useCardList>;
