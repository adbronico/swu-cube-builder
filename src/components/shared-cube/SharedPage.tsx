import { showBuilder, type View } from '../../state/view.ts';
import { ErrorBoundary } from '../shared/ErrorBoundary.tsx';
import { SharedCubeView } from './SharedCubeView.tsx';

interface Props {
  view: Exclude<View, { status: 'synergy' }>;
  onAdd: () => void;
}

/** What a share link opens: the cube, or a message while there is none to show. */
export function SharedPage({ view, onAdd }: Props) {
  if (view.status === 'loading') {
    return <Message text="Loading the cube…" />;
  }
  if (view.status === 'failed') {
    return <Message text={view.message} />;
  }
  // Someone else wrote the cube, so it must not keep the visitor from their own.
  return (
    <ErrorBoundary fallback={<Message text="This cube could not be shown." />}>
      <SharedCubeView shared={view} onAdd={onAdd} />
    </ErrorBoundary>
  );
}

function Message({ text }: { text: string }) {
  return (
    <main className="shared">
      <p role="status">{text}</p>
      <button onClick={showBuilder}>My cubes</button>
    </main>
  );
}
