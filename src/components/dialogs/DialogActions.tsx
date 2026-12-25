import type { ReactNode } from 'react';

/** The buttons at the bottom of a dialog. */
export function DialogActions({ children }: { children: ReactNode }) {
  return <div className="end">{children}</div>;
}
