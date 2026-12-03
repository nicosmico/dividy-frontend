import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import '@/index.css';
import { App } from './App';
import {
  captureInstallPrompt,
  getUsageContext,
  recordVisit,
  trackFirstOpenAsApp,
} from '@/features/install';
import { initAnalytics } from '@/lib/analytics';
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
// After rendering: posthog-js (if enabled at all) downloads when the browser is idle.
initAnalytics(getUsageContext);
trackFirstOpenAsApp();
