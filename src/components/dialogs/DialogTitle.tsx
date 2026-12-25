import type { ReactNode } from 'react';

/** The dialog is named after the element with this id, for screen readers. Only one dialog is open at a time. */
export const DIALOG_TITLE_ID = 'dialogTitle';

/** The heading of a dialog. */
export function DialogTitle({ children }: { children: ReactNode }) {
  return <h3 id={DIALOG_TITLE_ID}>{children}</h3>;
}
