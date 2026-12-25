const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };

/** Whether an element uses the arrow keys itself: a menu, or a text box with something in it. */
const usesArrows = (element: EventTarget | null) =>
  element instanceof HTMLSelectElement ||
  (element instanceof HTMLInputElement && element.type !== 'checkbox' && element.value !== '');

/** Left and right turn the page, except in a dialog and where they already do something else. Gives a way to stop. */
export function watchArrows(turn: (step: number) => void): () => void {
  const onKeyDown = (event: KeyboardEvent) => {
    const step = STEPS[event.key];
    const hasModifier = event.ctrlKey || event.altKey || event.metaKey || event.shiftKey;
    const isInDialog = document.querySelector('dialog[open]') !== null;
    if (!step || hasModifier || isInDialog || usesArrows(event.target)) {
      return;
    }
    event.preventDefault();
    turn(step);
  };

  document.addEventListener('keydown', onKeyDown);
  return () => document.removeEventListener('keydown', onKeyDown);
}
