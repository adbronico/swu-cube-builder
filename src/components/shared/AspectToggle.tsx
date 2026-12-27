import type { ReactNode } from 'react';
import { cap } from '../../logic/text.ts';
import { Dot } from './Dot.tsx';
import { Toggle } from './Toggle.tsx';

interface Props {
  aspect: string;
  /** How many times cards must have it, or 0 when it is not picked. */
  times: number;
  /** Whether a second click asks for the aspect twice. */
  canDouble: boolean;
  onClick: () => void;
  /** What to show beside its symbol. */
  children?: ReactNode;
}

/** A filter button for an aspect, with a mark in its corner when cards must have that aspect twice. */
export function AspectToggle({ aspect, times, canDouble, onClick, children }: Props) {
  const name = cap(aspect);
  const isDouble = times === 2;

  return (
    <Toggle
      className="aspect"
      title={canDouble ? `${name}. Click twice for double ${name}` : name}
      aria-label={isDouble ? `Double ${name}` : name}
      on={times > 0}
      onClick={onClick}
    >
      <Dot aspect={aspect} />
      {children}
      {isDouble && <span className="twice">×2</span>}
    </Toggle>
  );
}
