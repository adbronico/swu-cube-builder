import { useRef } from 'react';
import type { CardListControls } from '../../hooks/useCardList.ts';
import { usePageTurning } from '../../hooks/page-turning/usePageTurning.ts';
import { usePhone } from '../../hooks/usePhone.ts';
import { usePreload } from '../../hooks/usePreload.ts';
import { useScrollToTop } from '../../hooks/useScrollToTop.ts';
import { CardGrid } from './CardGrid.tsx';
import { Pager } from './Pager.tsx';
import { Toolbar } from './Toolbar.tsx';
import { TurnButton } from './TurnButton.tsx';
import { imagesOf } from '../shared/image-source.ts';

interface Props {
  controls: CardListControls;
  /** Whether its tab is open. This only matters on the phone layout, which shows one column at a time. */
  visible: boolean;
}

/** The middle column. */
export function CardArea({ controls, visible }: Props) {
  const { list, page, lastPage, goTo, nextCards } = controls;
  const phone = usePhone();

  // React does not cover wheel and swipe gestures or scrolling, so the hooks below work with the elements themselves.
  const area = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  usePageTurning({ area, stage, grid, page, lastPage, goTo, phone });
  useScrollToTop({ element: stage, list: list.shown, page, canScroll: visible || !phone });
  usePreload(nextCards.flatMap((card) => imagesOf(card)));

  return (
    <main ref={area}>
      <Toolbar controls={controls} />
      <div id="stage" ref={stage}>
        <TurnButton step={-1} controls={controls} />
        <div id="view">
          <CardGrid ref={grid} controls={controls} />
        </div>
        <TurnButton step={1} controls={controls} />
      </div>
      {!phone && <Pager controls={controls} />}
    </main>
  );
}
