import { closeDialog } from '../../state/dialog.ts';
import { DialogActions } from './DialogActions.tsx';
import { DialogTitle } from './DialogTitle.tsx';

/** Shows a share link to copy by hand, where the browser does not allow the page to copy it. */
export function LinkDialog({ link }: { link: string }) {
  return (
    <>
      <DialogTitle>Share this cube</DialogTitle>
      <div className="dim">Whoever opens this link can look at the cube, and add a copy of it.</div>
      <textarea
        readOnly
        autoFocus
        aria-label="Link"
        value={link}
        onFocus={(event) => event.target.select()}
      />
      <DialogActions>
        <button onClick={closeDialog}>Close</button>
      </DialogActions>
    </>
  );
}
