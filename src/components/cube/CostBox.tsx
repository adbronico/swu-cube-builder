import type { ReactNode } from 'react';

interface Props {
  /** Null for bases, which have no cost. */
  cost: number | null;
  /** How many cards are in the box, counting every copy. */
  count: number;
  children: ReactNode;
}

/** A box around the cards of one type that cost the same, with how many there are. */
export function CostBox({ cost, count, children }: Props) {
  return (
    <div className="cost-box">
      {cost !== null && (
        <h3>
          <span>Cost {cost}</span>
          <span>{count}</span>
        </h3>
      )}
      {children}
    </div>
  );
}
