import type { ReactNode } from 'react';

interface Props {
  /** What the buttons choose, for screen readers. */
  label: string;
  children: ReactNode;
}

/** Small buttons that belong together, wrapped over as many lines as they need. */
export function ButtonGroup({ label, children }: Props) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {children}
    </div>
  );
}
