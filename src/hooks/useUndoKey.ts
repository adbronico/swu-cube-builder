import { useEffect } from 'react';
import { undo } from '../state/store.ts';

const TEXT_FIELDS = 'textarea, input:not([type="checkbox"], [type="file"])';

/** Ctrl+Z takes back the last change, except while typing: then it belongs to the text. */
export function useUndoKey(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isUndo = (event.ctrlKey || event.metaKey) && event.key === 'z';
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
