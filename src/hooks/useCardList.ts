import { useState } from 'react';
import { followCube, makeList } from '../logic/card-list.ts';
import { NO_FILTERS, type Filters } from '../logic/filters.ts';
import { useStore } from '../state/create-store.ts';
import { synergyStore } from '../state/synergy.ts';
import { cubeOf, useCubes } from '../state/store.ts';
import { usePhone } from './usePhone.ts';
import { useShortWindow } from './useShortWindow.ts';

const PAGE_SIZE = 15;
/** On a phone, and in a low window, which has two rows of five instead of three. */
const SMALL_PAGE_SIZE = 10;

/** The filtered list of cards, and the page of it that is open. It follows every change to the cube. */
export function useCardList() {
  const state = useCubes();
  const { removal } = state;
  const synergyGroups = useStore(synergyStore);
  const cube = cubeOf(state);
  const phone = usePhone();
  const shortWindow = useShortWindow();
  const pageSize = phone || shortWindow ? SMALL_PAGE_SIZE : PAGE_SIZE;

  // The list depends on what was in it before the cube changed, so it is state and not worked out on each render.
  // Setting state here makes React render again at once, before anything outdated is shown.
  const [list, setList] = useState(() => makeList(NO_FILTERS, { cube, removal, synergyGroups }));
  const { source } = list;
  if (
    source.cube !== cube ||
    source.removal !== removal ||
    source.synergyGroups !== synergyGroups
  ) {
    setList(followCube(list, { cube, removal, synergyGroups }, pageSize));
  }

  const page = Math.floor(list.at / pageSize);
  const lastPage = Math.max(0, Math.ceil(list.shown.length / pageSize) - 1);
  const cardsOn = (index: number) => list.shown.slice(index * pageSize, (index + 1) * pageSize);

  /** Applies new filters, and starts again at the first page. */
  const setFilters = (change: (filters: Filters) => Filters) => {
    setList((old) => makeList(change(old.filters), old.source));
  };
  const goTo = (index: number) => {
    const nearest = Math.max(0, Math.min(lastPage, index));
    setList((old) => ({ ...old, at: nearest * pageSize }));
  };

  return {
    list,
    page,
    lastPage,
    pageCards: cardsOn(page),
    nextCards: cardsOn(page + 1),
    setFilters,
    goTo,
  };
}

export type CardListControls = ReturnType<typeof useCardList>;
