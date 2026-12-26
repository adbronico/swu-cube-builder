import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './components/App.tsx';
import { ErrorBoundary } from './components/shared/ErrorBoundary.tsx';
import { startAccounts } from './state/account.ts';
import { loadGroups } from './state/synergy.ts';
import { followAddress } from './state/view.ts';
import { followOtherTabs } from './state/store.ts';
import { isHomeAddress, startSync } from './state/sync.ts';
import './style.css';

followOtherTabs();
followAddress();
void loadGroups();
// At home, the home server syncs the cubes. The development server stands in for the public site.
if (isHomeAddress(location.hostname) && !import.meta.env.DEV) {
  startSync();
} else if (import.meta.env.VITE_FIREBASE_CONFIG) {
  startAccounts();
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary fallback="Something went wrong. Your cubes are still saved in this browser. Reload the page to go on.">
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
