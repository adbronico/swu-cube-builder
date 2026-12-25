import type { CardListControls } from '../../hooks/useCardList.ts';
import { NumberField } from '../shared/NumberField.tsx';
import { TurnButton } from './TurnButton.tsx';

/** The page number and its arrows. */
export function Pager({ controls }: { controls: CardListControls }) {
  const { page, lastPage, goTo } = controls;
  return (
    <nav id="pager" aria-label="Pages">
      <TurnButton step={-1} controls={controls} />
      Page
      <NumberField
        label="Page number"
        value={page + 1}
        min={1}
        max={lastPage + 1}
        onCommit={(number) => goTo(number - 1)}
      />
      <span>of {lastPage + 1}</span>
      <TurnButton step={1} controls={controls} />
    </nav>
  );
}
