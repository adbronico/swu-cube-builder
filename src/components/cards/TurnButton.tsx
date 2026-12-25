import type { CardListControls } from '../../hooks/useCardList.ts';

/** An arrow to the previous or next page. */
export function TurnButton({ step, controls: { page, lastPage, goTo } }: { step: -1 | 1; controls: CardListControls }) {
  const atEnd = page === (step < 0 ? 0 : lastPage);
  return <button className="turn" aria-disabled={atEnd} aria-label={step < 0 ? 'Previous page' : 'Next page'} onClick={() => goTo(page + step)}>{step < 0 ? '‹' : '›'}</button>;
}
