import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { closeDialog } from '../../state/dialog.ts';

/** A window over the page. Escape and clicking outside it close it. */
export function Modal({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current!.open) ref.current!.showModal(); }, []);
  const onMouseDown = (e: MouseEvent) => {
    const box = ref.current!.getBoundingClientRect();
    const inside = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
    if (e.target === ref.current && !inside) closeDialog();
  };
  return <dialog ref={ref} onClose={closeDialog} onMouseDown={onMouseDown}>{children}</dialog>;
}
