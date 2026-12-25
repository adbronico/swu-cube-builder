import {
  useLayoutEffect,
  useRef,
  type MouseEvent,
  type ReactNode,
  type SyntheticEvent,
} from 'react';
import { closeDialog } from '../../state/dialog.ts';
import { DIALOG_TITLE_ID } from './DialogTitle.tsx';
import { mayClose } from './unsaved-text.ts';

/** A window over the page. Escape and clicking outside it close it. */
export function Modal({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);

  // Only showModal() blocks the rest of the page and keeps the keyboard focus inside. The open attribute does not.
  // And only close() puts the focus back where it was.
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  // The browser reports a close a little later. By then, the window may be gone or open again.
  const onClose = () => {
    if (dialog.current && !dialog.current.open) {
      closeDialog();
    }
  };

  // Closed from here, and not by the browser, so that the page knows it at once.
  const onEscape = (event: SyntheticEvent<HTMLDialogElement>) => {
    if (event.target !== dialog.current) {
      return; // from the file picker in the dialog
    }
    event.preventDefault();
    if (mayClose()) {
      closeDialog();
    }
  };

  // The area around the window counts as part of it, so where the click was tells them apart.
  const closeIfOutside = (event: MouseEvent) => {
    const box = dialog.current!.getBoundingClientRect();
    const isInside =
      event.clientX >= box.left &&
      event.clientX <= box.right &&
      event.clientY >= box.top &&
      event.clientY <= box.bottom;
    if (event.target === dialog.current && !isInside && mayClose()) {
      closeDialog();
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby={DIALOG_TITLE_ID}
      onCancel={onEscape}
      onClose={onClose}
      onMouseDown={closeIfOutside}
    >
      {children}
    </dialog>
  );
}
