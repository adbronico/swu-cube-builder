import type { ReactNode } from 'react';

/** Buttons of equal width that fill one line. */
export function ButtonRow({ children }: { children: ReactNode }) {
  return <div className="row">{children}</div>;
}
