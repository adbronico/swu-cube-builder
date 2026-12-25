import { useState, type ChangeEvent } from 'react';
import { addDeck, deckOf } from '../../logic/cube.ts';
import { readList, type Missed } from '../../logic/lists.ts';
import { plural } from '../../logic/text.ts';
import { closeDialog } from '../../state/dialog.ts';
import { addCube, editCubeById, openedCube } from '../../state/store.ts';
import { DialogActions } from './DialogActions.tsx';
import { DialogTitle } from './DialogTitle.tsx';

export function ImportDialog() {
  const [openId] = useState(() => openedCube().id); // another device may delete it while the dialog is open
  const [text, setText] = useState('');
  const [report, setReport] = useState('');

  const readFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setText(await file.text());
    }
  };

  const importInto = (target: 'new' | 'open') => {
    const { cube, missed } = readList(text);
    const count = deckOf(cube).length;
    const message = `Imported ${plural(count, 'card')}`;

    if (count && target === 'open') {
      if (!editCubeById(openId, (current) => addDeck(current, cube), message)) {
        setReport('This cube was deleted on another device. Import the cards as a new cube.');
        return;
      }
    } else if (count) {
      addCube(cube, message);
    }

    if (count && !missed.length) {
      closeDialog();
      return;
    }
    // What was not found stays in the box, to be corrected and imported again.
    setText(missed.map(({ line }) => line).join('\n'));
    setReport(
      missed.length
        ? `Imported ${count}. Not found:\n${missed.map(explainMissed).join('\n')}`
        : 'Nothing to import yet.',
    );
  };

  return (
    <>
      <DialogTitle>Import cards</DialogTitle>
      <div className="dim">
        Paste one card per line, as a name (Luke Skywalker | Faithful Friend) or a set code
        (SOR_005),
        <br />
        or a JSON backup. Several copies (3 Vanquish) only count in a cube that is not singleton.
      </div>
      <textarea
        aria-label="Cards to import"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <input type="file" accept=".txt,.json" aria-label="Open a file" onChange={readFile} />
      <div id="missed" className="over" role="alert">
        {report}
      </div>
      <DialogActions>
        <button onClick={closeDialog}>Close</button>
        <button onClick={() => importInto('new')}>Import as new cube</button>
        <button onClick={() => importInto('open')}>Add to this cube</button>
      </DialogActions>
    </>
  );
}

function explainMissed({ line, versions }: Missed): string {
  return versions ? `${line} (${versions} versions: add the subtitle)` : line;
}
