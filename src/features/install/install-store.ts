import { useSyncExternalStore } from 'react';

import { track, type InstallSource } from '@/lib/analytics';
import { detectInstallPlatform, type InstallPlatform } from './platform';

/** The (non-standard) event Chromium fires when the app can be installed. */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface StoreState {
  deferred: BeforeInstallPromptEvent | null;
  /** `appinstalled` fired while this page was open. */
  installed: boolean;
}

let state: StoreState = { deferred: null, installed: false };
const listeners = new Set<() => void>();

function setState(next: StoreState) {
  state = next;
  for (const listener of listeners) listener();
}

/**
 * Starts capturing `beforeinstallprompt` (it fires early, before React
 * mounts, so `main.tsx` calls this first). The event is kept (after
 * `preventDefault()`, which hides the browser's own mini-bar) until the user
 * is invited; `appinstalled` marks the app as installed. Returns a cleanup
 * that also forgets what was captured.
 */
export function captureInstallPrompt(target: Window = window): () => void {
  const onPrompt = (event: Event) => {
    event.preventDefault();
    setState({ ...state, deferred: event as BeforeInstallPromptEvent });
  };
  const onInstalled = () => {
    setState({ deferred: null, installed: true });
    track('app_installed');
  };
  target.addEventListener('beforeinstallprompt', onPrompt);
  target.addEventListener('appinstalled', onInstalled);
  return () => {
    target.removeEventListener('beforeinstallprompt', onPrompt);
    target.removeEventListener('appinstalled', onInstalled);
    setState({ deferred: null, installed: false });
  };
}

/** Whether this page runs as an installed app (the `appinstalled` event counts too). */
export function isStandaloneNow(): boolean {
  return isStandalone(state.installed);
}

/**
 * Shows the browser's install dialog. `prompt()` works once per event, so the
 * event is cleared first (the platform then falls back to the manual steps).
 */
export async function promptInstall(source: InstallSource): Promise<void> {
  const event = state.deferred;
  if (!event) return;
  setState({ ...state, deferred: null });
  try {
    await event.prompt();
    const { outcome } = await event.userChoice;
    // The answer to the browser's dialog, not yet an install: that is
    // `app_installed` (appinstalled) once the browser confirms it.
    track('install_prompt_answered', { outcome, source });
  } catch {
    // Already used or blocked: nothing to do.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function isStandalone(installed: boolean): boolean {
  if (installed) return true;
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches
  ) {
    return true;
  }
  return (
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/**
 * The detected platform for this device. The standalone check is cheap and is
 * re-read on every store change; it cannot change otherwise without a reload.
 */
export function useInstallPlatform(): InstallPlatform {
  const { deferred, installed } = useSyncExternalStore(subscribe, () => state);
  return detectInstallPlatform({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    isStandalone: isStandalone(installed),
    hasInstallPrompt: deferred !== null,
  });
}
