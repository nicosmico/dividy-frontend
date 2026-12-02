/**
 * What this device remembers about inviting to install (every access in
 * try/catch: storage can be blocked, and then the card never shows).
 */
export const VISITS_KEY = 'divizy.install.visits';
export const DISMISSED_KEY = 'divizy.install.dismissed';
export const SESSION_KEY = 'divizy.install.session';

/**
 * Counts this browser session once (a marker in `sessionStorage` stops
 * reloads and navigation from counting again). Called when the app starts.
 */
export function recordVisit(
  local: Pick<Storage, 'getItem' | 'setItem'> = window.localStorage,
  session: Pick<Storage, 'getItem' | 'setItem'> = window.sessionStorage
): void {
  try {
    if (session.getItem(SESSION_KEY)) return;
    session.setItem(SESSION_KEY, '1');
    local.setItem(VISITS_KEY, String(readVisits(local) + 1));
  } catch {
    // Without storage the invitation simply never appears.
  }
}

export function readVisits(
  local: Pick<Storage, 'getItem'> = window.localStorage
): number {
  try {
    const visits = Number(local.getItem(VISITS_KEY));
    return Number.isInteger(visits) && visits > 0 ? visits : 0;
  } catch {
    return 0;
  }
}

export function isDismissed(
  local: Pick<Storage, 'getItem'> = window.localStorage
): boolean {
  try {
    return local.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissInvite(
  local: Pick<Storage, 'setItem'> = window.localStorage
): void {
  try {
    local.setItem(DISMISSED_KEY, '1');
  } catch {
    // The card still goes away for this screen.
  }
}

/** The card shows from the second session on. */
export const MIN_VISITS = 2;
