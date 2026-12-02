import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import '@/index.css';
import { App } from './App';
import { captureInstallPrompt, recordVisit } from '@/features/install';
import { registerServiceWorker } from './pwa';
import { listenForStaleChunks } from './stale-chunks';

listenForStaleChunks();
// `beforeinstallprompt` fires early: listen before React mounts.
captureInstallPrompt();
recordVisit();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

registerServiceWorker();
