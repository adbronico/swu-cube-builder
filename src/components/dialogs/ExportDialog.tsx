import { useRef, useState } from 'react';
import { FORMATS, type ExportFormat, type Format } from '../../logic/lists.ts';
import { packagesIn } from '../../logic/packages.ts';
import { closeDialog } from '../../state/dialog.ts';
import { copyText, download } from '../../state/sharing.ts';
import { openedCube } from '../../state/store.ts';
import { DialogActions } from './DialogActions.tsx';
import { DialogTitle } from './DialogTitle.tsx';

export function ExportDialog() {
  const cube = openedCube();
  const [format, setFormat] = useState<Format>('txt');
  const [copyLabel, setCopyLabel] = useState('Copy');
  const textBox = useRef<HTMLTextAreaElement>(null);
  const { write, hint, hasPackages }: ExportFormat = FORMATS[format];
  const content = write(cube);
  const leavesOutPackages = !hasPackages && packagesIn(cube).length > 0;
  const text = typeof content === 'string' ? content : null;

  const changeFormat = (next: Format) => {
    setFormat(next);
    setCopyLabel('Copy');
  };

  const copy = async (list: string) => {
    if (await copyText(list)) {
      setCopyLabel('Copied');
      return;
    }
    // The older way to copy, from a selected text box. It is the only one that works on plain http.
    textBox.current!.select();
    setCopyLabel(document.execCommand('copy') ? 'Copied' : 'Press Ctrl+C');
  };

  return (
    <>
      <DialogTitle>Export {cube.name}</DialogTitle>
      <select
        aria-label="Format"
        value={format}
        onChange={(event) => changeFormat(event.target.value as Format)}
      >
        {Object.entries(FORMATS).map(([key, { label }]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
      {hint && <p className="dim">{hint}</p>}
      {leavesOutPackages && (
        <p className="dim">
          The cards that come with leaders are not in this format. Excel and the backup have them.
        </p>
      )}
      {text !== null && <textarea ref={textBox} readOnly aria-label="Exported cube" value={text} />}
      <DialogActions>
        <button onClick={closeDialog}>Close</button>
        {text !== null && <button onClick={() => copy(text)}>{copyLabel}</button>}
        <button onClick={() => download(cube, format)}>Download</button>
      </DialogActions>
    </>
  );
}
