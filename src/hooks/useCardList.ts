import { useState } from 'react';
import { followCube, makeList } from '../logic/card-list.ts';
import { NO_FILTERS, type Filters } from '../logic/filters.ts';
import { cubeOf, useCubes } from '../state/store.ts';
import { usePhone } from './usePhone.ts';

const PAGE_SIZE = { pc: 15, phone: 10 };

/** The filtered list of cards, and the page of it that is open. It follows every change to the cube. */
export function useCardList() {
  const state = useCubes(), cube = cubeOf(state), { removal } = state;
  const pageSize = usePhone() ? PAGE_SIZE.phone : PAGE_SIZE.pc;
  const [list, setList] = useState(() => makeList(NO_FILTERS, { cube, removal }));
  if (list.source.cube !== cube || list.source.removal !== removal) setList(followCube(list, { cube, removal }, pageSize));

  const page = Math.floor(list.at / pageSize), lastPage = Math.max(0, Math.ceil(list.shown.length / pageSize) - 1);
  const cardsOn = (n: number) => list.shown.slice(n * pageSize, (n + 1) * pageSize);
  return {
    list, page, lastPage,
    pageCards: cardsOn(page),
    nextCards: cardsOn(page + 1),
    /** Applies new filters, and starts again at the first page. */
    setFilters: (change: (filters: Filters) => Filters) => setList((old) => makeList(change(old.filters), old.source)),
    goTo: (n: number) => setList((old) => ({ ...old, at: Math.max(0, Math.min(lastPage, n)) * pageSize })),
  };
}
export type CardListControls = ReturnType<typeof useCardList>;
