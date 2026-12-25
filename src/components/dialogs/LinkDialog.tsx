import { closeDialog } from '../../state/dialog.ts';

/** Shows a share link to copy by hand, where the browser does not allow the page to copy it. */
export function LinkDialog({ link }: { link: string }) {
  return <>
    <h3>Share this cube</h3>
    <div className="dim">Whoever opens this link gets their own copy.</div>
    <textarea readOnly autoFocus aria-label="Link" value={link} onFocus={(e) => e.target.select()} />
    <div className="end"><button onClick={closeDialog}>Close</button></div>
  </>;
}
