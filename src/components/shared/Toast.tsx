import { useStore } from '../../state/create-store.ts';
import { toastStore } from '../../state/toast.ts';

/** The message in the corner after a change, with a button to take it back. */
export function Toast() {
  const toast = useStore(toastStore);
  return (
    <div id="toast" role="status" hidden={!toast}>
      <span>{toast?.message}</span>
      {toast?.undo && <button onClick={toast.undo}>Undo</button>}
    </div>
  );
}
