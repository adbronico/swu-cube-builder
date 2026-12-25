import type { CardListControls } from '../../hooks/useCardList.ts';

interface Props {
  /** -1 for the previous page, 1 for the next. */
  step: -1 | 1;
  controls: CardListControls;
}

/** An arrow to the previous or next page. */
export function TurnButton({ step, controls }: Props) {
  const { page, lastPage, goTo } = controls;
  const isBack = step === -1;
  const atEnd = page === (isBack ? 0 : lastPage);

  // Marked as disabled, but not made so: it would lose the keyboard focus on the last page.
  return (
    <button
      className="turn"
      aria-disabled={atEnd}
      aria-label={isBack ? 'Previous page' : 'Next page'}
      onClick={() => goTo(page + step)}
    >
      {isBack ? '‹' : '›'}
    </button>
  );
}
