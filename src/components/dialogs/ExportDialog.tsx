import { useRef, useState } from 'react';
import { FORMATS, type Format } from '../../logic/lists.ts';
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
  const text = FORMATS[format].write(cube);

  const changeFormat = (next: Format) => {
    setFormat(next);
    setCopyLabel('Copy');
  };

  const copy = async () => {
    if (await copyText(text)) {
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
      <textarea ref={textBox} readOnly aria-label="Exported cube" value={text} />
      <DialogActions>
        <button onClick={closeDialog}>Close</button>
        <button onClick={copy}>{copyLabel}</button>
        <button onClick={() => download(cube, format)}>Download</button>
      </DialogActions>
    </>
  );
}
