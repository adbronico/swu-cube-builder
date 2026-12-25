import { useEffect, useLayoutEffect, useRef } from 'react';
import type { CardListControls } from '../../hooks/useCardList.ts';
import { usePageTurning } from '../../hooks/usePageTurning.ts';
import { usePhone } from '../../hooks/usePhone.ts';
import type { Card } from '../../types.ts';
import { CardGrid } from './CardGrid.tsx';
import { Pager } from './Pager.tsx';
import { Toolbar } from './Toolbar.tsx';
import { TurnButton } from './TurnButton.tsx';
import { imageOf } from './image-source.ts';

const PRELOAD_DELAY_MS = 250;

/** The middle column. */
export function CardArea({ controls, visible }: { controls: CardListControls; visible: boolean }) {
  const { list: { shown }, page, lastPage, goTo, nextCards } = controls, phone = usePhone();
  const area = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), grid = useRef<HTMLDivElement>(null);
  usePageTurning({ area, stage, grid, page, lastPage, goTo, phone });
  usePreload(nextCards, phone);

  // A new page starts at its top. A hidden list cannot scroll, so that waits until its tab is opened.
  const toTop = useRef(false);
  useLayoutEffect(() => { toTop.current = true; }, [shown, page]);
  useLayoutEffect(() => {
    if (!visible && phone) return;
    if (toTop.current) stage.current!.scrollTop = 0;
    toTop.current = false;
  }, [shown, page, visible, phone]);

  return <main ref={area}>
    <Toolbar controls={controls} />
    <div id="stage" ref={stage}>
      <TurnButton step={-1} controls={controls} />
      <div id="view"><CardGrid ref={grid} controls={controls} /></div>
      <TurnButton step={1} controls={controls} />
    </div>
    {!phone && <Pager controls={controls} />}
  </main>;
}

/** Fetches the next page's pictures, so that they are ready before it is turned to. */
function usePreload(cards: Card[], bothSides: boolean) {
  const sources = cards.flatMap((c) => [imageOf(c), bothSides && c.type === 'leader' ? imageOf(c, true) : undefined]).filter((src) => src !== undefined).join('\n');
  useEffect(() => {
    let images: HTMLImageElement[] = [];
    const timer = setTimeout(() => { images = sources.split('\n').filter(Boolean).map((src) => Object.assign(new Image(), { src })); }, PRELOAD_DELAY_MS);
    return () => {
      clearTimeout(timer);
      for (const img of images) if (!img.complete) img.removeAttribute('src');
    };
  }, [sources]);
}
