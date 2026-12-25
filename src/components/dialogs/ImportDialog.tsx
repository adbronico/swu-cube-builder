import { useState } from 'react';
import { addDeck, deckOf } from '../../logic/cube.ts';
import { readList } from '../../logic/lists.ts';
import { plural } from '../../logic/text.ts';
import { closeDialog } from '../../state/dialog.ts';
import { addCube, editCube } from '../../state/store.ts';

export function ImportDialog() {
  const [text, setText] = useState(''), [report, setReport] = useState('');
  const importInto = (target: 'new' | 'open') => {
    const { cube, missed } = readList(text), n = deckOf(cube).length, message = `Imported ${plural(n, 'card')}`;
    if (n && target === 'open') editCube((q) => addDeck(q, cube), message);
    else if (n) addCube(cube, message);
    if (n && !missed.length) { closeDialog(); return; }
    // What was not found stays in the box, to be corrected and imported again.
    setText(missed.map(({ line }) => line).join('\n'));
    const lines = missed.map(({ line, versions }) => line + (versions ? ` (${versions} versions: add the subtitle)` : ''));
    setReport(missed.length ? `Imported ${n}. Not found:\n${lines.join('\n')}` : 'Nothing to import yet.');
  };
  return <>
    <h3>Import cards</h3>
    <div className="dim">Paste one card per line, as a name (Luke Skywalker | Faithful Friend) or a set code (SOR_005),<br />or a JSON backup. Several copies (3 Vanquish) only count in a cube that is not singleton.</div>
    <textarea aria-label="Cards to import" value={text} onChange={(e) => setText(e.target.value)} />
    <input type="file" accept=".txt,.json" aria-label="Open a file" onChange={async (e) => { const file = e.target.files?.[0]; if (file) setText(await file.text()); }} />
    <div id="missed" className="over">{report}</div>
    <div className="end">
      <button onClick={closeDialog}>Close</button>
      <button onClick={() => importInto('new')}>Import as new cube</button>
      <button onClick={() => importInto('open')}>Add to this cube</button>
    </div>
  </>;
}
