import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './components/App.tsx';
import { startAccounts } from './state/account.ts';
import { followOtherTabs } from './state/store.ts';
import { isHomeAddress, startSync } from './state/sync.ts';
import './style.css';

followOtherTabs();
// At home, the home server syncs the cubes. The development server stands in for the public site.
if (isHomeAddress(location.hostname) && !import.meta.env.DEV) startSync();
else if (import.meta.env.VITE_FIREBASE_CONFIG) startAccounts();

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
