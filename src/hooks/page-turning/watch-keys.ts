import { isDialogOpen, isKeyPress } from '../key-events.ts';

const ARROW_STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };
/** For the left hand, while the right one is on a laptop's trackpad. */
const LETTER_STEPS: Record<string, number> = { a: -1, d: 1 };

const isTextBox = (element: EventTarget | null): element is HTMLInputElement =>
  element instanceof HTMLInputElement && element.type !== 'checkbox';

/** Whether an element uses the arrow keys itself: a menu, or a text box with something in it. */
const usesArrows = (element: EventTarget | null) =>
  element instanceof HTMLSelectElement || (isTextBox(element) && element.value !== '');

/** Whether an element uses letters itself: a menu jumps to an option, and any text box can be typed in. */
const usesLetters = (element: EventTarget | null) =>
  element instanceof HTMLSelectElement || isTextBox(element);

/**
 * The left and right arrows turn the page, and so do A and D, except in a dialog and where they already do something
 * else. Gives a way to stop.
 */
export function watchKeys(turn: (step: number) => void): () => void {
  const onKeyDown = (event: Event) => {
    if (!isKeyPress(event) || isDialogOpen()) {
      return;
    }
    const letterStep = LETTER_STEPS[event.key.toLowerCase()]; // a capital with Caps Lock on
    const step = ARROW_STEPS[event.key] ?? letterStep;
    const hasModifier = event.ctrlKey || event.altKey || event.metaKey || event.shiftKey;
    const isTaken = letterStep ? usesLetters(event.target) : usesArrows(event.target);
    if (!step || hasModifier || isTaken) {
      return;
    }
    event.preventDefault();
    turn(step);
  };

  document.addEventListener('keydown', onKeyDown);
  return () => document.removeEventListener('keydown', onKeyDown);
}
