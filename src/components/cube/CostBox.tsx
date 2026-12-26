import type { ReactNode } from 'react';

interface Props {
  /** Such as "Cost 2", or null for cards without a cost, such as bases. */
  title: string | null;
  /** How many cards are in the box, counting every copy. */
  count: number;
  children: ReactNode;
}

/** A box around the cards of one type that cost the same, with how many there are. */
export function CostBox({ title, count, children }: Props) {
  return (
    <div className="cost-box">
      {title && (
        <h3>
          <span>{title}</span>
          <span>{count}</span>
        </h3>
      )}
      {children}
    </div>
  );
}
