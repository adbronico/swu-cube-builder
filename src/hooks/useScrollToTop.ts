import { useLayoutEffect, useRef, type RefObject } from 'react';
import type { Card } from '../types.ts';

interface Options {
  element: RefObject<HTMLElement | null>;
  list: Card[];
  page: number;
  /** An element cannot scroll while it is hidden. */
  canScroll: boolean;
}

/** Shows a new list or page from its top. If it cannot scroll yet, that waits until it can. */
export function useScrollToTop({ element, list, page, canScroll }: Options): void {
  const isDue = useRef(false);

  useLayoutEffect(() => {
    isDue.current = true;
  }, [list, page]);

  useLayoutEffect(() => {
    if (canScroll && isDue.current) {
      element.current!.scrollTo({ top: 0 });
      isDue.current = false;
    }
  }, [element, list, page, canScroll]);
}
