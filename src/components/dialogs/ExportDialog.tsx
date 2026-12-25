import { useRef, useState } from 'react';
import { FORMATS, type Format } from '../../logic/lists.ts';
import { closeDialog } from '../../state/dialog.ts';
import { copyText, download } from '../../state/sharing.ts';
import { openedCube } from '../../state/store.ts';

export function ExportDialog() {
  const cube = openedCube(), [format, setFormat] = useState<Format>('txt'), [copied, setCopied] = useState('Copy');
  const box = useRef<HTMLTextAreaElement>(null), text = FORMATS[format].write(cube);
  const copy = async () => {
    if (await copyText(text)) { setCopied('Copied'); return; }
    box.current!.select();
    setCopied(document.execCommand('copy') ? 'Copied' : 'Press Ctrl+C'); // the only way on plain http
  };
  return <>
    <h3>Export {cube.name}</h3>
    <select aria-label="Format" value={format} onChange={(e) => { setFormat(e.target.value as Format); setCopied('Copy'); }}>
      {Object.entries(FORMATS).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
    </select>
    <textarea ref={box} readOnly aria-label="Exported cube" value={text} />
    <div className="end">
      <button onClick={closeDialog}>Close</button>
      <button onClick={copy}>{copied}</button>
      <button onClick={() => download(cube, format)}>Download</button>
    </div>
  </>;
}
