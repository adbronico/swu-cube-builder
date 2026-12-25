import { useEffect } from 'react';

let hasUnsavedText = false;

/** For a dialog with a lot to type: while this is true, closing it by accident asks first. */
export function useUnsavedText(isUnsaved: boolean): void {
  useEffect(() => {
    hasUnsavedText = isUnsaved;
    return () => {
      hasUnsavedText = false;
    };
  }, [isUnsaved]);
}

/** Whether the open dialog may close. Asks the person if that would lose what they typed. */
export const mayClose = () =>
  !hasUnsavedText || window.confirm('Close without saving? What you typed will be lost.');
