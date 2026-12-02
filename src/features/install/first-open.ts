import { track } from '@/lib/analytics';
import { isStandaloneNow } from './install-store';

export const FIRST_APP_OPEN_KEY = 'divizy.install.first-app-open';

/**
 * Sends `first_opened_as_app` once per device: the first time Divizy runs in
 * standalone mode (home-screen app). It is the only install signal that also
 * works on iPhone, where `appinstalled` never fires. The flag is written
 * before sending; without storage nothing is sent (it would repeat on every
 * start).
 */
export function trackFirstOpenAsApp(
  local: Pick<Storage, 'getItem' | 'setItem'> = window.localStorage,
  standalone: boolean = isStandaloneNow()
): void {
  if (!standalone) return;
  try {
    if (local.getItem(FIRST_APP_OPEN_KEY)) return;
    local.setItem(FIRST_APP_OPEN_KEY, '1');
  } catch {
    return;
  }
  track('first_opened_as_app');
}
