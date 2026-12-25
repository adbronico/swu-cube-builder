import type { ReactNode } from 'react';

interface Props {
  title: string;
  children: ReactNode;
}

/** A part of a side panel, with its heading. */
export function Section({ title, children }: Props) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
