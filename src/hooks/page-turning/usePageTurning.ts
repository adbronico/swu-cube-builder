import { useEffect, useEffectEvent, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { watchKeys } from './watch-keys.ts';
import { watchSwipes } from './watch-swipes.ts';
import { watchWheel } from './watch-wheel.ts';

interface Options {
  /** Where the wheel turns pages. */
  area: RefObject<HTMLElement | null>;
  /** The part that scrolls, where swipes turn pages. */
  stage: RefObject<HTMLElement | null>;
  /** The cards, which follow the finger. */
  grid: RefObject<HTMLElement | null>;
  page: number;
  lastPage: number;
  goTo: (page: number) => void;
  phone: boolean;
}

/** Turns pages with the mouse wheel, a trackpad, a finger, the arrow keys, or A and D. */
export function usePageTurning({ area, stage, grid, page, lastPage, goTo, phone }: Options): void {
  // Effect events see the newest page without the listeners below being removed and added again for every page.
  const canTurn = useEffectEvent((step: number) => page + step >= 0 && page + step <= lastPage);

  /** Gives false if there is no page that way. */
  const turn = useEffectEvent((step: number) => {
    if (!canTurn(step)) {
      return false;
    }
    flushSync(() => goTo(page + step)); // shown at once, so that a swipe can slide the new page in
    return true;
  });

  useEffect(() => watchWheel(area.current!, stage.current!, (step) => turn(step)), [area, stage]);

  useEffect(() => watchKeys((step) => turn(step)), []);

  useEffect(() => {
    if (!phone) {
      return undefined;
    }
    return watchSwipes({
      stage: stage.current!,
      grid: grid.current!,
      turn: (step) => turn(step),
      canTurn: (step) => canTurn(step),
    });
  }, [phone, stage, grid]);
}
