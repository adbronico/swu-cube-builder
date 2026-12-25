import type { ComponentProps } from 'react';

interface Props extends ComponentProps<'button'> {
  on: boolean;
}

/** A button that is on or off. */
export function Toggle({ on, ...props }: Props) {
  return <button aria-pressed={on} {...props} />;
}
