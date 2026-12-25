import type { ComponentProps } from 'react';

/** A button that is on or off. */
export const Toggle = ({ on, ...props }: { on: boolean } & ComponentProps<'button'>) => <button aria-pressed={on} {...props} />;
