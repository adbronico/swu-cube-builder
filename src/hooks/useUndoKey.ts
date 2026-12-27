import { useEffect } from 'react';
import { undo } from '../state/store.ts';
import { isDialogOpen, isKeyPress } from './key-events.ts';

const TEXT_FIELDS = 'textarea, input:not([type="checkbox"], [type="file"])';

/** Ctrl+Z takes back the last change, except in a dialog, and while typing: then it belongs to the text. */
export function useUndoKey(): void {
  useEffect(() => {
    const onKeyDown = (event: Event) => {
      if (!isKeyPress(event) || isDialogOpen()) {
        return;
      }
      const hasModifier = (event.ctrlKey || event.metaKey) && !event.shiftKey;
      const isUndo = hasModifier && event.key.toLowerCase() === 'z';
      const isTyping = (event.target as Element).matches(TEXT_FIELDS);
      if (isUndo && !isTyping) {
        event.preventDefault();
        undo();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);
}
