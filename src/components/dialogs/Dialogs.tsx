import { useStore } from '../../state/create-store.ts';
import { dialogStore, type DialogState } from '../../state/dialog.ts';
import { AccountDialog } from './account/AccountDialog.tsx';
import { CardDetails } from './CardDetails.tsx';
import { ExportDialog } from './ExportDialog.tsx';
import { ImportDialog } from './import/ImportDialog.tsx';
import { LinkDialog } from './LinkDialog.tsx';
import { Modal } from './Modal.tsx';
import { NameDialog } from './NameDialog.tsx';
import { NewCubeDialog } from './NewCubeDialog.tsx';
import { NotesDialog } from './NotesDialog.tsx';
import { SharedCardDetails } from './SharedCardDetails.tsx';
import { ShareDialog } from './share/ShareDialog.tsx';

/** Whichever window is open, if any. */
export function Dialogs() {
  const dialog = useStore(dialogStore);
  return (
    dialog && (
      <Modal>
        <Contents dialog={dialog} />
      </Modal>
    )
  );
}

function Contents({ dialog }: { dialog: DialogState }) {
  switch (dialog.kind) {
    case 'details':
      return <CardDetails card={dialog.card} />;
    case 'sharedDetails':
      return <SharedCardDetails card={dialog.card} />;
    case 'newCube':
      return <NewCubeDialog />;
    case 'name':
      return <NameDialog {...dialog} />;
    case 'notes':
      return <NotesDialog />;
    case 'account':
      return <AccountDialog />;
    case 'export':
      return <ExportDialog />;
    case 'import':
      return <ImportDialog />;
    case 'share':
      return <ShareDialog id={dialog.id} />;
    case 'link':
      return <LinkDialog link={dialog.link} />;
  }
}
