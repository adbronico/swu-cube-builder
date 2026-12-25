import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './components/App.tsx';
import { followOtherTabs } from './state/store.ts';
import { startSync } from './state/sync.ts';
import './style.css';

followOtherTabs();
startSync();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
